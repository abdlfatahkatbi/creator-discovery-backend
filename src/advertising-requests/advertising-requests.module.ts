import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { AdvertisingRequestsController } from './advertising-requests.controller';
import { AdvertisingRequestsService } from './advertising-requests.service';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [AdvertisingRequestsController],
  providers: [AdvertisingRequestsService],
})
export class AdvertisingRequestsModule {}
