// Handles all authentication-related HTTP endpoints.
import {
  Controller,
  Post,
  Body,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Throttle, SkipThrottle } from '@nestjs/throttler';
import { ApiBearerAuth } from '@nestjs/swagger';
import type { Request } from 'express';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { ConfirmTokenDto } from './dto/confirm-token.dto';
import { RequestPasswordResetDto } from './dto/request-password-reset.dto';
import { ConfirmPasswordResetDto } from './dto/confirm-password-reset.dto';

const ONE_MINUTE = 60_000;
const FIFTEEN_MINUTES = 15 * ONE_MINUTE;
const ONE_HOUR = 60 * ONE_MINUTE;

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // Decision 7: 3 new accounts max per hour per IP.
  @Throttle({ default: { limit: 3, ttl: ONE_HOUR } })
  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  // Decision 7: 5 failed attempts max per 15 minutes per account/IP.
  @Throttle({ default: { limit: 5, ttl: FIFTEEN_MINUTES } })
  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  // Not covered by Decision 7: token rotation needs a little headroom.
  @Throttle({ default: { limit: 10, ttl: ONE_MINUTE } })
  @Post('refresh')
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refreshTokens(dto);
  }

  // Authenticated users are not brute-forcing logout.
  @SkipThrottle()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @Post('logout')
  logout(@Req() request: Request) {
    const user = request.user as { userId: string; role: string };
    return this.authService.logout(user.userId);
  }

  // Decision 7: resending a confirmation link is capped at 5 per hour per email.
  @Throttle({ default: { limit: 5, ttl: ONE_HOUR } })
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('verify-email/request')
  requestEmailVerification(@Req() request: Request) {
    const user = request.user as { userId: string; role: string };
    return this.authService.requestEmailVerification(user.userId);
  }

  // Single-use token, already bounded by its 24h expiry.
  @SkipThrottle()
  @Post('verify-email/confirm')
  confirmEmailVerification(@Body() dto: ConfirmTokenDto) {
    return this.authService.confirmEmailVerification(dto.token);
  }

  // Decision 7: resending a reset link is capped at 5 per hour per email.
  @Throttle({ default: { limit: 5, ttl: ONE_HOUR } })
  @Post('password-reset/request')
  requestPasswordReset(@Body() dto: RequestPasswordResetDto) {
    return this.authService.requestPasswordReset(dto.email);
  }

  // Guards against token guessing by shortening the window.
  @Throttle({ default: { limit: 5, ttl: FIFTEEN_MINUTES } })
  @Post('password-reset/confirm')
  confirmPasswordReset(@Body() dto: ConfirmPasswordResetDto) {
    return this.authService.confirmPasswordReset(dto.token, dto.newPassword);
  }
}
