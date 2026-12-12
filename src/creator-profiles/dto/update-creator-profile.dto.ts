import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { Category } from '../../generated/prisma/enums';
import { SocialAccountDto } from './social-account.dto';

export const MAX_CATEGORIES = 4;
export const MAX_SOCIAL_ACCOUNTS = 5;

export class UpdateCreatorProfileDto {
  @IsOptional()
  @IsString()
  @Length(2, 60)
  displayName?: string;

  @IsOptional()
  @IsUrl({ require_protocol: true })
  avatarUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  bio?: string;

  @IsOptional()
  @IsString()
  @Length(2, 60)
  country?: string;

  @IsOptional()
  @IsString()
  @Length(2, 60)
  city?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_CATEGORIES)
  @IsEnum(Category, { each: true })
  categories?: Category[];

  // A full replacement: the array sent becomes the creator's final set.
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_SOCIAL_ACCOUNTS)
  @ValidateNested({ each: true })
  @Type(() => SocialAccountDto)
  socialAccounts?: SocialAccountDto[];
}
