import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module'; // FIX: needed so JwtAuthGuard's dependencies resolve here
import { CreatorProfilesController } from './creator-profiles.controller';
import { CreatorProfilesService } from './creator-profiles.service';

@Module({
  imports: [PrismaModule, AuthModule], // FIX: added AuthModule
  controllers: [CreatorProfilesController],
  providers: [CreatorProfilesService],
  exports: [CreatorProfilesService],
})
export class CreatorProfilesModule {}
