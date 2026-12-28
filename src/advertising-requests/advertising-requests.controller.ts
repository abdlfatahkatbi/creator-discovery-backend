import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Role } from '../generated/prisma/enums';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/types/authenticated-user';
import { AdvertisingRequestsService } from './advertising-requests.service';
import { CreateAdvertisingRequestDto } from './dto/create-advertising-request.dto';

@ApiTags('advertising-requests')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADVERTISER)
@Controller('advertising-requests')
export class AdvertisingRequestsController {
  constructor(private readonly service: AdvertisingRequestsService) {}

  @Throttle({ default: { limit: 5, ttl: 3_600_000 } })
  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateAdvertisingRequestDto,
  ) {
    return this.service.create(user.userId, dto);
  }
}
