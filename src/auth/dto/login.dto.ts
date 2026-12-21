import { IsEmail, IsString, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/**
 * Data Transfer Object for user login.
 */

export class LoginDto {
  @ApiProperty({ example: 'test1@example.com' })
  @IsEmail({}, { message: 'Please provide a valid email address' })
  email: string;

  // The password field is required and must be a non-empty string.
  @ApiProperty({ example: 'Password1234' })
  @IsString()
  @IsNotEmpty({ message: 'Password is required' })
  password: string;
}
