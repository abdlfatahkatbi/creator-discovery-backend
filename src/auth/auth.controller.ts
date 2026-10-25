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
import { Throttle, SkipThrottle } from '@nestjs/throttler'; // FIX: rate limiting per endpoint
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
// FIX: removed RequestUnlockDto — unlock flow deleted

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Throttle({ default: { limit: 3, ttl: 60000 } }) // FIX: max 3 registrations per minute per IP
  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Throttle({ default: { limit: 5, ttl: 60000 } }) // FIX: max 5 login attempts per minute — replaces lockedUntil
  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Throttle({ default: { limit: 10, ttl: 60000 } }) // FIX: refresh is less sensitive but still limited
  @Post('refresh')
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refreshTokens(dto);
  }

  @SkipThrottle() // FIX: authenticated users are not brute-forcing logout
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @Post('logout')
  logout(@Req() request: Request) {
    const user = request.user as { userId: string; role: string };
    return this.authService.logout(user.userId);
  }

  @Throttle({ default: { limit: 3, ttl: 60000 } }) // FIX: prevent email spam
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('verify-email/request')
  requestEmailVerification(@Req() request: Request) {
    const user = request.user as { userId: string; role: string };
    return this.authService.requestEmailVerification(user.userId);
  }

  @SkipThrottle() // FIX: token verification is single-use and already rate-limited by token expiry
  @Post('verify-email/confirm')
  confirmEmailVerification(@Body() dto: ConfirmTokenDto) {
    return this.authService.confirmEmailVerification(dto.token);
  }

  @Throttle({ default: { limit: 3, ttl: 60000 } }) // FIX: prevent password-reset email flooding
  @Post('password-reset/request')
  requestPasswordReset(@Body() dto: RequestPasswordResetDto) {
    return this.authService.requestPasswordReset(dto.email);
  }

  @Throttle({ default: { limit: 5, ttl: 60000 } }) // FIX: prevent brute-force token guessing
  @Post('password-reset/confirm')
  confirmPasswordReset(@Body() dto: ConfirmPasswordResetDto) {
    return this.authService.confirmPasswordReset(dto.token, dto.newPassword);
  }

  // FIX: deleted unlock-account/request and unlock-account/confirm — replaced by Throttler
}
