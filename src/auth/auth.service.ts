import { Role } from '../generated/prisma/enums';
import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { randomInt } from 'crypto';
import { MailService } from '../mail/mail.service';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { LoginDto } from './dto/login.dto';
import * as argon2 from 'argon2';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';

function parseDurationToMs(value: string): number {
  const m = value.match(/^(\d+)([smhd])$/);
  if (!m) return 7 * 24 * 60 * 60 * 1000;
  const n = Number(m[1]);
  const mult: Record<string, number> = {
    s: 1000,
    m: 60_000,
    h: 3_600_000,
    d: 86_400_000,
  };
  return n * mult[m[2]];
}

// Excludes 0/O, 1/I/L on purpose — characters a tired human can misread when
// copying a code off an email. Generated with crypto.randomInt, not
// Math.random(): Math.random() is not cryptographically secure and must
// never be used to generate anything security-sensitive.
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 6;
const CODE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const MAX_CODE_ATTEMPTS = 5;

function generateVerificationCode(): string {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  }
  return code;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly mailService: MailService,
  ) {}

  async register(dto: RegisterDto) {
    const existingUser = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existingUser) {
      throw new ConflictException({
        code: 'AUTH_EMAIL_ALREADY_EXISTS',
        message: 'Email already registered',
      });
    }
    const hashedPassword = await argon2.hash(dto.password);
    const newUser = await this.prisma.user.create({
      data: {
        email: dto.email,
        password: hashedPassword,
        phone: dto.phone,
        role: dto.role,
      },
    });

    // Send the first verification code immediately — the user has no access
    // token yet, so they can't call a protected "send me a code" route.
    const verificationEmailSent = await this.sendVerificationCode(
      newUser.id,
      newUser.email,
    );
    return {
      id: newUser.id,
      email: newUser.email,
      role: newUser.role,
      emailVerified: newUser.emailVerified,
      verificationEmailSent,
    };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (!user) {
      throw new UnauthorizedException({
        code: 'CREDENTIALS_INVALID_AUTH',
        message: 'Invalid email or password',
      });
    }

    // this lines
    const isPasswordValid = await argon2.verify(user.password, dto.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException({
        code: 'CREDENTIALS_INVALID_AUTH',
        message: 'Invalid email or password',
      });
    }

    // Password is correct, so it's now safe (no enumeration risk — they
    // already proved they know the password) to tell them specifically that
    // the account exists but isn't verified yet.
    if (!user.emailVerified) {
      throw new ForbiddenException({
        code: 'EMAIL_NOT_VERIFIED_AUTH',
        message: 'Please verify your email before logging in',
      });
    }

    const accessToken = this.generateAccessToken(user.id, user.role);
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

  async logout(userId: string) {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revoked: false },
      data: { revoked: true },
    });
    return { message: 'Logged out successfully' };
  }

  async refreshTokens(dto: RefreshTokenDto) {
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
    const storedTokens = await this.prisma.refreshToken.findMany({
      where: {
        userId: payload.sub,
        revoked: false,
        expiresAt: { gt: new Date() },
      },
    });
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
    await this.prisma.refreshToken.update({
      where: { id: matchedTokenId },
      data: { revoked: true },
    });
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
    });
    if (!user) {
      throw new BadRequestException({
        code: 'TOKEN_EXPIRED_OR_INVALID_AUTH',
        message: 'Refresh token is expired or invalid',
      });
    }
    const accessToken = this.generateAccessToken(user.id, user.role);
    const newRefreshToken = await this.generateRefreshToken(user.id);
    return {
      accessToken,
      refreshToken: newRefreshToken,
    };
  }

  private generateAccessToken(userId: string, role: Role): string {
    return this.jwtService.sign(
      { sub: userId, role },
      {
        secret: process.env.JWT_ACCESS_SECRET,
        expiresIn: process.env.JWT_ACCESS_EXPIRES_IN as any,
      },
    );
  }

  private async generateRefreshToken(userId: string): Promise<string> {
    const refreshToken = this.jwtService.sign(
      { sub: userId },
      {
        secret: process.env.JWT_REFRESH_SECRET,
        expiresIn: process.env.JWT_REFRESH_EXPIRES_IN as any,
      },
    );
    const hashedToken = await argon2.hash(refreshToken);
    await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash: hashedToken,
        expiresAt: new Date(
          Date.now() +
            parseDurationToMs(process.env.JWT_REFRESH_EXPIRES_IN as string),
        ), // FIX: كان ثابت 7 أيام — الآن متطابق مع متغير البيئة
      },
    });
    return refreshToken;
  }

  // Shared by register() (always) and requestEmailVerification() (resend).
  // Invalidates any older unused codes for this purpose first, so only the
  // most recent code a user received is ever valid.
  private async sendVerificationCode(userId: string, email: string) {
    await this.prisma.actionToken.updateMany({
      where: { userId, purpose: 'EMAIL_VERIFICATION', used: false },
      data: { used: true },
    });

    const code = generateVerificationCode();
    const codeHash = await argon2.hash(code);
    const created = await this.prisma.actionToken.create({
      data: {
        userId,
        tokenHash: codeHash,
        purpose: 'EMAIL_VERIFICATION',
        expiresAt: new Date(Date.now() + CODE_TTL_MS),
      },
    });

    try {
      await this.mailService.sendMail(
        email,
        'Your verification code',
        `<p>Your verification code is:</p><p style="font-size:24px;font-weight:bold;letter-spacing:4px">${code}</p><p>It expires in 15 minutes.</p>`,
      );
      return true;
    } catch {
      // Don't leave an unusable code behind, and don't fail the whole request.
      await this.prisma.actionToken
        .delete({ where: { id: created.id } })
        .catch(() => {});
      return false;
    }
  }

  // Public, unauthenticated: a user who can't log in yet (not verified) must
  // still be able to ask for a fresh code. Always returns the same generic
  // message whether or not the email exists or is already verified — same
  // anti-enumeration pattern as requestPasswordReset() below.
  async requestEmailVerification(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (user && !user.emailVerified) {
      await this.sendVerificationCode(user.id, user.email);
    }
    return {
      message: 'If this email exists and is unverified, a code has been sent',
    };
  }

  async confirmEmailVerification(email: string, code: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new BadRequestException({
        code: 'CODE_EXPIRED_OR_INVALID_AUTH',
        message: 'Code is expired or invalid',
      });
    }

    const stored = await this.prisma.actionToken.findFirst({
      where: {
        userId: user.id,
        purpose: 'EMAIL_VERIFICATION',
        used: false,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!stored) {
      throw new BadRequestException({
        code: 'CODE_EXPIRED_OR_INVALID_AUTH',
        message: 'Code is expired or invalid',
      });
    }

    const isMatch = await argon2.verify(stored.tokenHash, code);
    if (!isMatch) {
      const attempts = stored.failedAttempts + 1;
      // At 5 wrong attempts, the code is burned — a fresh one must be
      // requested. This is what stops someone from brute-forcing all
      // ~700,000 possible 6-character codes by just trying forever.
      await this.prisma.actionToken.update({
        where: { id: stored.id },
        data: {
          failedAttempts: attempts,
          ...(attempts >= MAX_CODE_ATTEMPTS ? { used: true } : {}),
        },
      });
      throw new BadRequestException({
        code: 'CODE_EXPIRED_OR_INVALID_AUTH',
        message:
          attempts >= MAX_CODE_ATTEMPTS
            ? 'Too many wrong attempts. Please request a new code'
            : 'Code is expired or invalid',
      });
    }

    await this.prisma.actionToken.update({
      where: { id: stored.id },
      data: { used: true },
    });
    await this.prisma.user.update({
      where: { id: user.id },
      data: { emailVerified: true },
    });
    return { message: 'Email verified successfully' };
  }

  async requestPasswordReset(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (user) {
      const token = this.jwtService.sign(
        { sub: user.id, purpose: 'PASSWORD_RESET' },
        { secret: process.env.JWT_ACTION_SECRET, expiresIn: '15m' },
      );
      const hashedToken = await argon2.hash(token);
      const created = await this.prisma.actionToken.create({
        // FIX: للتراجع
        data: {
          userId: user.id,
          tokenHash: hashedToken,
          purpose: 'PASSWORD_RESET',
          expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        },
      });
      const link = `${process.env.FRONTEND_URL}/reset-password?token=${token}`;
      try {
        // FIX: حذف الرمز إذا فشل البريد
        await this.mailService.sendMail(
          user.email,
          'Reset your password',
          `<p>Click to reset your password:</p><p><a href="${link}">${link}</a></p>`,
        );
      } catch (e) {
        await this.prisma.actionToken
          .delete({ where: { id: created.id } })
          .catch(() => {});
        throw e;
      }
    }
    return { message: 'If this email exists, a reset link has been sent' };
  }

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
    await this.prisma.refreshToken.updateMany({
      where: { userId: payload.sub, revoked: false },
      data: { revoked: true },
    });
    return { message: 'Password reset successfully' };
  }

  // FIX: حذف requestAccountUnlock و confirmAccountUnlock كاملاً — الحماية عبر Rate Limiting
}
