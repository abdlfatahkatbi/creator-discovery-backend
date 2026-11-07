import { Controller, Get, Query } from '@nestjs/common';
import { ApiQuery, ApiTags } from '@nestjs/swagger';
import { getCategories, getPlatforms } from './catalog.constants';
import { CatalogQueryDto } from './dto/catalog-query.dto';

@ApiTags('catalog')
@Controller()
export class CatalogController {
  @ApiQuery({ name: 'lang', enum: ['ar', 'en'], required: false })
  @Get('categories')
  categories(@Query() query: CatalogQueryDto) {
    return getCategories(query.lang);
  }

  @ApiQuery({ name: 'lang', enum: ['ar', 'en'], required: false })
  @Get('platforms')
  platforms(@Query() query: CatalogQueryDto) {
    return getPlatforms(query.lang);
  }
}
