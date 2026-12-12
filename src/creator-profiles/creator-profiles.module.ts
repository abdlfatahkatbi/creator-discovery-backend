import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { CreatorProfilesController } from './creator-profiles.controller';
import { CreatorProfilesService } from './creator-profiles.service';

@Module({
  imports: [PrismaModule],
  controllers: [CreatorProfilesController],
  providers: [CreatorProfilesService],
  exports: [CreatorProfilesService],
})
export class CreatorProfilesModule {}
