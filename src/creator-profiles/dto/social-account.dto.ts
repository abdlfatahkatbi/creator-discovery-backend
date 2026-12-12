import {
  IsEnum,
  IsInt,
  IsOptional,
  IsUrl,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { Platform } from '../../generated/prisma/enums';

export class SocialAccountDto {
  @IsEnum(Platform)
  platform: Platform;

  @IsUrl({ require_protocol: true })
  url: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  followersCount?: number;
}

export class SocialAccountsDto {
  @ValidateNested({ each: true })
  @Type(() => SocialAccountDto)
  accounts: SocialAccountDto[];
}
