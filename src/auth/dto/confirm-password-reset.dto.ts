import { IsString, MinLength, Matches, IsNotEmpty } from 'class-validator'; // FIX: add IsNotEmpty
import { ApiProperty } from '@nestjs/swagger';

export class ConfirmPasswordResetDto {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIs...' })
  @IsString()
  @IsNotEmpty({ message: 'Token is required' }) // FIX: was no empty check
  token: string;

  @ApiProperty({ example: 'NewPassword123' })
  @IsString()
  @IsNotEmpty({ message: 'New password is required' }) // FIX: was no empty check
  @MinLength(12, { message: 'Password must be at least 12 characters long' }) // FIX: add message
  @Matches(/[A-Z]/, {
    message: 'Password must contain at least one uppercase letter',
  }) // FIX: add message
  @Matches(/[0-9]/, { message: 'Password must contain at least one number' }) // FIX: add message
  newPassword: string;
}
