import { IsEmail, IsString, Length } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

// A short code (unlike a JWT) carries no identity inside it, so the request
// must say explicitly whose code this is — that's why `email` is required
// here, while the old ConfirmTokenDto only needed `token`.
export class ConfirmEmailVerificationDto {
  @ApiProperty({ example: 'test1@example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'A3K9P2' })
  @IsString()
  @Length(6, 6, { message: 'Code must be exactly 6 characters' })
  code: string;
}
