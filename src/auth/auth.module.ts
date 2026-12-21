// Registers Prisma, Passport, JWT signing, Mail, and the JWT strategy.
import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { MailModule } from '../mail/mail.module';
import { JwtStrategy } from './strategies/jwt.strategy';

@Module({
  imports: [
    PrismaModule,
    MailModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.register({}), // FIX: no global Throttler here — configured once in AppModule
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy],
  // FIX: without this, PassportModule's internal provider (AuthModuleOptions)
  // stays locked inside AuthModule — any other module trying to use
  // JwtAuthGuard (which needs that provider) fails to start.
  exports: [PassportModule],
})
export class AuthModule {}
