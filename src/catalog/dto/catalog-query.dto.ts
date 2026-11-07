import { IsIn, IsOptional } from 'class-validator';
import type { Lang } from '../catalog.constants';

export class CatalogQueryDto {
  @IsOptional()
  @IsIn(['ar', 'en'])
  lang: Lang = 'ar';
}
