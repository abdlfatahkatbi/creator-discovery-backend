import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { PrismaModule } from '../prisma/prisma.module';

// the AuthModule is responsible for handling authentication-related
// functionality in the application. It imports the PrismaModule for
// database interactions and the JwtModule for JWT-based authentication.
// The module provides the AuthService for business logic and the AuthController
// for handling HTTP requests related to authentication.

//

@Module({
  imports: [PrismaModule, JwtModule.register({})],
  controllers: [AuthController],
  providers: [AuthService],
})
export class AuthModule {}
