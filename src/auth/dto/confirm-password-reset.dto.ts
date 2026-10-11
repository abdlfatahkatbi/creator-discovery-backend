import { IsString, MinLength, Matches } from 'class-validator';

export class ConfirmPasswordResetDto {
  @IsString()
  token: string;

  @IsString()
  @MinLength(12)
  @Matches(/[A-Z]/)
  @Matches(/[0-9]/)
  newPassword: string;
}
