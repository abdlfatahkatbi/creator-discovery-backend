import { Role } from '../generated/prisma/enums';
import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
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
    return {
      id: newUser.id,
      email: newUser.email,
      role: newUser.role,
      emailVerified: newUser.emailVerified,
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
    const created = await this.prisma.actionToken.create({
      // FIX: نحفظ المرجع للتراجع إذا فشل البريد
      data: {
        userId: user.id,
        tokenHash: hashedToken,
        purpose: 'EMAIL_VERIFICATION',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
    const link = `${process.env.FRONTEND_URL}/verify-email?token=${token}`;
    try {
      // FIX: إذا فشل البريد نحذف الرمز اليتيم بدل تركه في القاعدة
      await this.mailService.sendMail(
        user.email,
        'Verify your email address',
        `<p>Click the link below to verify your email:</p><p><a href="${link}">${link}</a></p>`,
      );
    } catch (e) {
      await this.prisma.actionToken
        .delete({ where: { id: created.id } })
        .catch(() => {});
      throw e;
    }
    return { message: 'Verification email sent' };
  }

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
