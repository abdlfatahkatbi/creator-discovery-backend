import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module'; // FIX: needed so JwtAuthGuard's dependencies resolve here
import { AdvertiserProfilesController } from './advertiser-profiles.controller';
import { AdvertiserProfilesService } from './advertiser-profiles.service';

@Module({
  imports: [PrismaModule, AuthModule], // FIX: added AuthModule
  controllers: [AdvertiserProfilesController],
  providers: [AdvertiserProfilesService],
  exports: [AdvertiserProfilesService],
})
export class AdvertiserProfilesModule {}
