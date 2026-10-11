import { Role } from '../generated/prisma/enums';
import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  BadRequestException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { MailService } from '../mail/mail.service';
import { RefreshTokenDto } from './dto/refresh-token.dto';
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
    private readonly mailService: MailService,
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
      throw new ConflictException({
        code: 'AUTH_EMAIL_ALREADY_EXISTS',
        message: 'Email already registered',
      });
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
      throw new UnauthorizedException({
        code: 'CREDENTIALS_INVALID_AUTH',
        message: 'Invalid email or password',
      });
    }

    // Prevent login attempts while the account is locked.
    // Per spec, there is no automatic unlock after any duration —
    // the account stays locked until the manual unlock-account flow clears it.
    if (user.lockedUntil !== null) {
      throw new HttpException(
        {
          code: 'LOCKED_ACCOUNT_AUTH',
          message: 'Account is temporarily locked. Please try again later.',
        },
        HttpStatus.LOCKED,
      );
    }

    // Verify the submitted password against the Argon2 password hash.
    const isPasswordValid = await argon2.verify(user.password, dto.password);

    if (!isPasswordValid) {
      // Atomic increment avoids the race condition of read-then-write.
      const updatedUser = await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: { increment: 1 },
        },
      });

      if (updatedUser.failedLoginAttempts >= 5) {
        await this.prisma.user.update({
          where: { id: user.id },
          data: {
            lockedUntil: new Date(Date.now() + 60 * 60 * 1000),
          },
        });
      }

      throw new UnauthorizedException({
        code: 'CREDENTIALS_INVALID_AUTH',
        message: 'Invalid email or password',
      });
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
   * Revokes all active refresh tokens for the given user (used on logout).
   */
  async logout(userId: string) {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revoked: false },
      data: { revoked: true },
    });

    return { message: 'Logged out successfully' };
  }

  // Verifies a refresh token, rotates it, and issues a new token pair.
  async refreshTokens(dto: RefreshTokenDto) {
    // Step 1: verify the token's signature and expiration using the refresh secret.
    let payload: { sub: string };
    try {
      payload = this.jwtService.verify(dto.refreshToken, {
        secret: process.env.JWT_REFRESH_SECRET,
      });
    } catch {
      throw new BadRequestException({
        code: 'TOKEN_EXPIRED_OR_INVALID_AUTH',
        message: 'Refresh token is expired or invalid',
      });
    }

    // Step 2: fetch all active (non-revoked, non-expired) refresh tokens for this user.
    const storedTokens = await this.prisma.refreshToken.findMany({
      where: {
        userId: payload.sub,
        revoked: false,
        expiresAt: { gt: new Date() },
      },
    });

    // Step 3: find the stored hash that matches the raw token we received.
    let matchedTokenId: string | null = null;
    for (const stored of storedTokens) {
      const isMatch = await argon2.verify(stored.tokenHash, dto.refreshToken);
      if (isMatch) {
        matchedTokenId = stored.id;
        break;
      }
    }

    if (!matchedTokenId) {
      throw new BadRequestException({
        code: 'TOKEN_EXPIRED_OR_INVALID_AUTH',
        message: 'Refresh token is expired or invalid',
      });
    }

    // Step 4: rotation — revoke the old token before issuing new ones.
    await this.prisma.refreshToken.update({
      where: { id: matchedTokenId },
      data: { revoked: true },
    });

    // Step 5: load the user to get their current role for the new access token.
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
    });

    if (!user) {
      throw new BadRequestException({
        code: 'TOKEN_EXPIRED_OR_INVALID_AUTH',
        message: 'Refresh token is expired or invalid',
      });
    }

    // Step 6: issue a brand-new pair.
    const accessToken = this.generateAccessToken(user.id, user.role);
    const newRefreshToken = await this.generateRefreshToken(user.id);

    return {
      accessToken,
      refreshToken: newRefreshToken,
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

  // Sends a 24-hour email verification link to the given user.
  async requestEmailVerification(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });

    if (!user) {
      throw new UnauthorizedException({
        code: 'CREDENTIALS_INVALID_AUTH',
        message: 'Invalid email or password',
      });
    }

    const token = this.jwtService.sign(
      { sub: user.id, purpose: 'EMAIL_VERIFICATION' },
      { secret: process.env.JWT_ACTION_SECRET, expiresIn: '24h' },
    );

    const hashedToken = await argon2.hash(token);

    await this.prisma.actionToken.create({
      data: {
        userId: user.id,
        tokenHash: hashedToken,
        purpose: 'EMAIL_VERIFICATION',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });

    const link = `${process.env.FRONTEND_URL}/verify-email?token=${token}`;

    await this.mailService.sendMail(
      user.email,
      'Verify your email address',
      `<p>Click the link below to verify your email:</p><p><a href="${link}">${link}</a></p>`,
    );

    return { message: 'Verification email sent' };
  }

  // Verifies the email confirmation token and marks the user as verified.
  async confirmEmailVerification(token: string) {
    let payload: { sub: string; purpose: string };
    try {
      payload = this.jwtService.verify(token, {
        secret: process.env.JWT_ACTION_SECRET,
      });
    } catch {
      throw new BadRequestException({
        code: 'TOKEN_EXPIRED_OR_INVALID_AUTH',
        message: 'Link is expired or invalid',
      });
    }

    const storedTokens = await this.prisma.actionToken.findMany({
      where: {
        userId: payload.sub,
        purpose: 'EMAIL_VERIFICATION',
        used: false,
        expiresAt: { gt: new Date() },
      },
    });

    let matchedTokenId: string | null = null;
    for (const stored of storedTokens) {
      const isMatch = await argon2.verify(stored.tokenHash, token);
      if (isMatch) {
        matchedTokenId = stored.id;
        break;
      }
    }

    if (!matchedTokenId) {
      throw new BadRequestException({
        code: 'TOKEN_EXPIRED_OR_INVALID_AUTH',
        message: 'Link is expired or invalid',
      });
    }

    await this.prisma.actionToken.update({
      where: { id: matchedTokenId },
      data: { used: true },
    });

    await this.prisma.user.update({
      where: { id: payload.sub },
      data: { emailVerified: true },
    });

    return { message: 'Email verified successfully' };
  }

  // Sends a 15-minute password reset link. Always returns the same
  // response whether the email exists or not (prevents account enumeration).
  async requestPasswordReset(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (user) {
      const token = this.jwtService.sign(
        { sub: user.id, purpose: 'PASSWORD_RESET' },
        { secret: process.env.JWT_ACTION_SECRET, expiresIn: '15m' },
      );

      const hashedToken = await argon2.hash(token);

      await this.prisma.actionToken.create({
        data: {
          userId: user.id,
          tokenHash: hashedToken,
          purpose: 'PASSWORD_RESET',
          expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        },
      });

      const link = `${process.env.FRONTEND_URL}/reset-password?token=${token}`;
      await this.mailService.sendMail(
        user.email,
        'Reset your password',
        `<p>Click to reset your password:</p><p><a href="${link}">${link}</a></p>`,
      );
    }

    return { message: 'If this email exists, a reset link has been sent' };
  }

  // Verifies the reset token and updates the password.
  async confirmPasswordReset(token: string, newPassword: string) {
    let payload: { sub: string };
    try {
      payload = this.jwtService.verify(token, {
        secret: process.env.JWT_ACTION_SECRET,
      });
    } catch {
      throw new BadRequestException({
        code: 'TOKEN_EXPIRED_OR_INVALID_AUTH',
        message: 'Link is expired or invalid',
      });
    }

    const storedTokens = await this.prisma.actionToken.findMany({
      where: {
        userId: payload.sub,
        purpose: 'PASSWORD_RESET',
        used: false,
        expiresAt: { gt: new Date() },
      },
    });

    let matchedTokenId: string | null = null;
    for (const stored of storedTokens) {
      if (await argon2.verify(stored.tokenHash, token)) {
        matchedTokenId = stored.id;
        break;
      }
    }

    if (!matchedTokenId) {
      throw new BadRequestException({
        code: 'TOKEN_EXPIRED_OR_INVALID_AUTH',
        message: 'Link is expired or invalid',
      });
    }

    await this.prisma.actionToken.update({
      where: { id: matchedTokenId },
      data: { used: true },
    });

    const hashedPassword = await argon2.hash(newPassword);

    await this.prisma.user.update({
      where: { id: payload.sub },
      data: { password: hashedPassword },
    });

    // Security best practice: revoke all active sessions after a password change.
    await this.prisma.refreshToken.updateMany({
      where: { userId: payload.sub, revoked: false },
      data: { revoked: true },
    });

    return { message: 'Password reset successfully' };
  }

  // Sends an account-unlock link. Only sends if the account is actually locked.
  async requestAccountUnlock(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (user && user.lockedUntil !== null) {
      const token = this.jwtService.sign(
        { sub: user.id, purpose: 'ACCOUNT_UNLOCK' },
        { secret: process.env.JWT_ACTION_SECRET, expiresIn: '15m' },
      );

      const hashedToken = await argon2.hash(token);

      await this.prisma.actionToken.create({
        data: {
          userId: user.id,
          tokenHash: hashedToken,
          purpose: 'ACCOUNT_UNLOCK',
          expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        },
      });

      const link = `${process.env.FRONTEND_URL}/unlock-account?token=${token}`;
      await this.mailService.sendMail(
        user.email,
        'Unlock your account',
        `<p>Click to unlock your account:</p><p><a href="${link}">${link}</a></p>`,
      );
    }

    return {
      message: 'If this account is locked, an unlock link has been sent',
    };
  }

  // Verifies the unlock token and clears the account lock.
  async confirmAccountUnlock(token: string) {
    let payload: { sub: string };
    try {
      payload = this.jwtService.verify(token, {
        secret: process.env.JWT_ACTION_SECRET,
      });
    } catch {
      throw new BadRequestException({
        code: 'TOKEN_EXPIRED_OR_INVALID_AUTH',
        message: 'Link is expired or invalid',
      });
    }

    const storedTokens = await this.prisma.actionToken.findMany({
      where: {
        userId: payload.sub,
        purpose: 'ACCOUNT_UNLOCK',
        used: false,
        expiresAt: { gt: new Date() },
      },
    });

    let matchedTokenId: string | null = null;
    for (const stored of storedTokens) {
      if (await argon2.verify(stored.tokenHash, token)) {
        matchedTokenId = stored.id;
        break;
      }
    }

    if (!matchedTokenId) {
      throw new BadRequestException({
        code: 'TOKEN_EXPIRED_OR_INVALID_AUTH',
        message: 'Link is expired or invalid',
      });
    }

    await this.prisma.actionToken.update({
      where: { id: matchedTokenId },
      data: { used: true },
    });

    await this.prisma.user.update({
      where: { id: payload.sub },
      data: { lockedUntil: null, failedLoginAttempts: 0 },
    });

    return { message: 'Account unlocked successfully' };
  }
}
