import { IsEnum, IsOptional, IsString, Length } from 'class-validator';
import { AdvertiserType } from '../../generated/prisma/enums';

// All fields are optional at the DTO level because this same shape serves
// both the first PATCH (which the service requires to be complete) and
// every later PATCH (which may touch a single field). The "must all be
// present together the first time" rule is business logic, not a shape
// rule — so it lives in the service, not here. See advertiser-profiles.service.ts.
export class UpdateAdvertiserProfileDto {
  @IsOptional()
  @IsString()
  @Length(2, 100)
  businessName?: string;

  @IsOptional()
  @IsEnum(AdvertiserType)
  type?: AdvertiserType;

  @IsOptional()
  @IsString()
  @Length(2, 60)
  category?: string;

  @IsOptional()
  @IsString()
  @Length(5, 150)
  address?: string;

  @IsOptional()
  @IsString()
  @Length(2, 60)
  contactName?: string;

  @IsOptional()
  @IsString()
  @Length(6, 20)
  phone?: string;
}
