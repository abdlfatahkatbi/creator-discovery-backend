import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class CreateSubscriptionDto {
  @ApiProperty({ example: '3f2b8c1e-9a4d-4e7b-b1c2-5d6e7f8a9b0c' })
  @IsUUID()
  planId: string;
}
