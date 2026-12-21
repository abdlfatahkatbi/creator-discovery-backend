import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '../generated/prisma/enums';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/types/authenticated-user';
import { AdvertiserProfilesService } from './advertiser-profiles.service';
import { UpdateAdvertiserProfileDto } from './dto/update-advertiser-profile.dto';

// No public routes here at all (unlike creator-profiles): Decision 5 says
// advertiser data is never exposed publicly, so every route below requires
// both a valid token (JwtAuthGuard) and the ADVERTISER role (RolesGuard).
@ApiTags('advertiser-profiles')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADVERTISER)
@Controller('advertiser-profiles')
export class AdvertiserProfilesController {
  constructor(private readonly service: AdvertiserProfilesService) {}

  @Get('me')
  getMine(@CurrentUser() user: AuthenticatedUser) {
    // userId comes only from the verified JWT, never from the request body
    // or a URL param — this is what makes it impossible for one advertiser
    // to read or edit another advertiser's profile (no IDOR).
    return this.service.findMine(user.userId);
  }

  @Patch('me')
  updateMine(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateAdvertiserProfileDto,
  ) {
    return this.service.upsertMine(user.userId, dto);
  }
}
