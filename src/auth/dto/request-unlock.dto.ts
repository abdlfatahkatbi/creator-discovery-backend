import { IsEmail } from 'class-validator';
export class RequestUnlockDto {
  @IsEmail()
  email: string;
}
