import { IsString, IsNotEmpty } from 'class-validator';

export class ConfirmTokenDto {
  @IsString()
  @IsNotEmpty({ message: 'Token is required' })
  token: string;
}
