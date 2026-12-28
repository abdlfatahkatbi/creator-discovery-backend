import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsIn,
  IsNumber,
  IsPositive,
  IsString,
  Length,
  Max,
} from 'class-validator';
import { Platform } from '../../generated/prisma/enums';

export const OBJECTIVES = ['SALES', 'AWARENESS', 'OPENING', 'OFFER'];
export const AUDIENCES = ['MEN', 'WOMEN', 'KIDS', 'YOUTH', 'FAMILIES'];
export const PLATFORM_CHOICES = [...Object.values(Platform), 'ANY'];
export const BUDGET_CURRENCIES = ['USD', 'SYP'] as const;
export const TIMELINES = ['ONE_WEEK', 'TWO_WEEKS', 'ONE_MONTH', 'FLEXIBLE'];

export class CreateAdvertisingRequestDto {
  @ApiProperty({ example: 'ألبسة ولادي' })
  @IsString()
  @Length(2, 100)
  productOrService: string;

  @ApiProperty({ enum: OBJECTIVES, example: 'SALES' })
  @IsIn(OBJECTIVES)
  objective: string;

  @ApiProperty({ enum: AUDIENCES, isArray: true, example: ['FAMILIES'] })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsIn(AUDIENCES, { each: true })
  targetAudience: string[];

  @ApiProperty({ enum: PLATFORM_CHOICES, isArray: true, example: ['ANY'] })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsIn(PLATFORM_CHOICES, { each: true })
  preferredPlatforms: string[];

  @ApiProperty({ example: 'سوريا' })
  @IsString()
  @Length(2, 60)
  preferredCountry: string;

  @ApiProperty({ example: 'حلب' })
  @IsString()
  @Length(2, 60)
  preferredCity: string;

  @ApiProperty({ example: 200 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Max(999999999999)
  budgetAmount: number;

  @ApiProperty({ enum: BUDGET_CURRENCIES, example: 'USD' })
  @IsIn(BUDGET_CURRENCIES)
  budgetCurrency: (typeof BUDGET_CURRENCIES)[number];

  @ApiProperty({ enum: TIMELINES, example: 'TWO_WEEKS' })
  @IsIn(TIMELINES)
  expectedTimeline: string;

  @ApiProperty({ example: 'بدي معلن بحلب يعمل إعلان لمحل ألبسة الولاد' })
  @IsString()
  @Length(10, 1000)
  additionalRequirements: string;
}
