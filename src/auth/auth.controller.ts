import { Controller, Post, Body } from '@nestjs/common';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';

/**
the AuthController handles HTTP requests related to authentication, 
specifically user registration. It defines a POST endpoint for registering 
new users and delegates the registration logic to the AuthService. 
The controller ensures that incoming requests are validated against the RegisterDto 
before processing.
 **/

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }
}
