import { Role } from '../generated/prisma/enums';
import {
  Injectable,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { LoginDto } from './dto/login.dto';
import * as argon2 from 'argon2';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  /**
   * Registers a new user account.
   *
   * The method verifies that the email is not already in use,
   * securely hashes the password using Argon2, and creates
   * the user record in the database.
   */
  async register(dto: RegisterDto) {
    // Check whether another user is already registered with the same email.
    const existingUser = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (existingUser) {
      throw new ConflictException('Email already registered');
    }

    // Hash the password before storing it in the database.
    // Plain-text passwords must never be stored.
    const hashedPassword = await argon2.hash(dto.password);

    // Create the new user using the hashed password.
    const newUser = await this.prisma.user.create({
      data: {
        email: dto.email,
        password: hashedPassword,
        phone: dto.phone,
        role: dto.role,
      },
    });

    // Return only safe user information.
    // Sensitive fields such as the password are not exposed.
    return {
      id: newUser.id,
      email: newUser.email,
      role: newUser.role,
      emailVerified: newUser.emailVerified,
    };
  }

  /**
   * Authenticates a user using their email and password.
   *
   * If the credentials are valid, the method resets failed login attempts,
   * generates an access token and a refresh token, and returns them to the client.
   */
  async login(dto: LoginDto) {
    // Find the user by email.
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    // Use a generic error message to avoid revealing
    // whether the email exists in the system.
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    // Prevent login attempts while the account is temporarily locked.
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new UnauthorizedException(
        'Account is temporarily locked. Please try again later.',
      );
    }

    // Verify the submitted password against the Argon2 password hash.
    const isPasswordValid = await argon2.verify(user.password, dto.password);

    if (!isPasswordValid) {
      // Increase the failed login counter after an invalid password.
      const attempts = user.failedLoginAttempts + 1;

      // Lock the account after five consecutive failed attempts.
      const shouldLock = attempts >= 5;

      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: attempts,

          // Lock the account for one hour when the limit is reached.
          // Otherwise, keep the account unlocked.
          lockedUntil: shouldLock
            ? new Date(Date.now() + 60 * 60 * 1000)
            : null,
        },
      });

      throw new UnauthorizedException('Invalid email or password');
    }

    // Reset failed login attempts after a successful login.
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    });

    // Generate a short-lived access token for API authentication.
    const accessToken = this.generateAccessToken(user.id, user.role);

    // Generate and persist a refresh token for obtaining new access tokens.
    const refreshToken = await this.generateRefreshToken(user.id);

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        emailVerified: user.emailVerified,
      },
    };
  }

  /**
   * Generates a JWT access token.
   *
   * The access token contains the user ID and role.
   * These values can later be used by authentication guards
   * and role-based authorization logic.
   */
  private generateAccessToken(userId: string, role: Role): string {
    return this.jwtService.sign(
      { sub: userId, role },
      {
        secret: process.env.JWT_ACCESS_SECRET,
        expiresIn: process.env.JWT_ACCESS_EXPIRES_IN as any,
      },
    );
  }

  /**
   * Generates a JWT refresh token and stores a hashed version in the database.
   *
   * The raw refresh token is returned to the client, while only its hash
   * is stored in the database. This prevents leaked database data from
   * being directly used to authenticate a user.
   */
  private async generateRefreshToken(userId: string): Promise<string> {
    // Create a refresh token containing only the user ID.
    const refreshToken = this.jwtService.sign(
      { sub: userId },
      {
        secret: process.env.JWT_REFRESH_SECRET,
        expiresIn: process.env.JWT_REFRESH_EXPIRES_IN as any,
      },
    );

    // Hash the refresh token before storing it in the database.
    const hashedToken = await argon2.hash(refreshToken);

    // Store the hashed token with a seven-day expiration date.
    await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash: hashedToken,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    // Return the raw token to the client.
    return refreshToken;
  }
}
