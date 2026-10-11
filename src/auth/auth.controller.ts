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
import { RequestUnlockDto } from './dto/request-unlock.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('refresh')
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refreshTokens(dto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  @Post('logout')
  logout(@Req() request: Request) {
    const user = request.user as { userId: string; role: string };
    return this.authService.logout(user.userId);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('verify-email/request')
  requestEmailVerification(@Req() request: Request) {
    const user = request.user as { userId: string; role: string };
    return this.authService.requestEmailVerification(user.userId);
  }

  @Post('verify-email/confirm')
  confirmEmailVerification(@Body() dto: ConfirmTokenDto) {
    return this.authService.confirmEmailVerification(dto.token);
  }

  @Post('password-reset/request')
  requestPasswordReset(@Body() dto: RequestPasswordResetDto) {
    return this.authService.requestPasswordReset(dto.email);
  }

  @Post('password-reset/confirm')
  confirmPasswordReset(@Body() dto: ConfirmPasswordResetDto) {
    return this.authService.confirmPasswordReset(dto.token, dto.newPassword);
  }

  @Post('unlock-account/request')
  requestAccountUnlock(@Body() dto: RequestUnlockDto) {
    return this.authService.requestAccountUnlock(dto.email);
  }

  @Post('unlock-account/confirm')
  confirmAccountUnlock(@Body() dto: ConfirmTokenDto) {
    return this.authService.confirmAccountUnlock(dto.token);
  }
}
