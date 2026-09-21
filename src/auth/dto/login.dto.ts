import { IsEmail, IsString, IsNotEmpty } from 'class-validator';

/**
 * Data Transfer Object for user login.
 */

//  the LoginDto class defines the structure and validation rules for the login request payload. It ensures that the email is a valid email address and that the password is a non-empty string.
export class LoginDto {
  @IsEmail({}, { message: 'Please provide a valid email address' })
  email: string;

  // The password field is required and must be a non-empty string.
  @IsString()
  @IsNotEmpty({ message: 'Password is required' })
  password: string;
}
