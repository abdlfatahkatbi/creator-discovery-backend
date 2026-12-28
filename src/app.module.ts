import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { AdvertisingRequestsModule } from './advertising-requests/advertising-requests.module';
import { MailModule } from './mail/mail.module';
import { CatalogModule } from './catalog/catalog.module';
import { CreatorProfilesModule } from './creator-profiles/creator-profiles.module';
import { AdvertiserProfilesModule } from './advertiser-profiles/advertiser-profiles.module';

@Module({
  imports: [
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60000, limit: 20 }]),
    PrismaModule,
    AuthModule,
    MailModule,
    CatalogModule,
    CreatorProfilesModule,
    AdvertiserProfilesModule,
    AdvertisingRequestsModule,
  ],
  controllers: [AppController],
  providers: [AppService, { provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
