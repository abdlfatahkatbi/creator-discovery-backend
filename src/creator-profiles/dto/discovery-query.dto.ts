import {
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { Category, Platform } from '../../generated/prisma/enums';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

export const DISCOVERY_SORTS = ['recent', 'followers'] as const;
export type DiscoverySort = (typeof DISCOVERY_SORTS)[number];

export class DiscoveryQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(Category)
  category?: Category;

  @IsOptional()
  @IsEnum(Platform)
  platform?: Platform;

  @IsOptional()
  @IsString()
  @Length(2, 60)
  country?: string;

  @IsOptional()
  @IsString()
  @Length(2, 60)
  city?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minFollowers?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  maxFollowers?: number;

  @IsOptional()
  @IsString()
  @Length(2, 60)
  search?: string;

  @IsOptional()
  @IsIn(DISCOVERY_SORTS)
  sortBy: DiscoverySort = 'recent';
}
