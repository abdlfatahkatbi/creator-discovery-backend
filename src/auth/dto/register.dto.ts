import {
  IsEmail,
  IsString,
  MinLength,
  Matches,
  IsIn,
  IsNotEmpty,
} from 'class-validator';
import { Role } from '../../generated/prisma/enums';

/**
 * Data Transfer Object for user registration.
 **/

export class RegisterDto {
  @IsEmail({}, { message: 'Please provide a valid email address' })
  email: string;

  // The password field is required and must meet specific security criteria.
  @IsString()
  @MinLength(12, { message: 'Password must be at least 12 characters long' })
  @Matches(/[A-Z]/, {
    message: 'Password must contain at least one uppercase letter',
  })
  @Matches(/[0-9]/, { message: 'Password must contain at least one number' })
  password: string;

  // the phone field is required and must be a non-empty string.
  @IsString()
  @IsNotEmpty({ message: 'Phone number is required' })
  phone: string;

  // The role field is required and must be either 'CREATOR' or 'ADVERTISER'.
  @IsString()
  @IsNotEmpty({ message: 'Role is required' })
  @IsIn(['CREATOR', 'ADVERTISER'], {
    message: 'Role must be either CREATOR or ADVERTISER',
  })
  role: Role;
}
