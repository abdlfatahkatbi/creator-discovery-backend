import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core'; // FIX: for global guard
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler'; // FIX: global rate limiting
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { MailModule } from './mail/mail.module';

@Module({
  imports: [
    ThrottlerModule.forRoot([
      // FIX: global limit 20 req/min — overridden per endpoint via @Throttle
      { name: 'default', ttl: 60000, limit: 20 },
    ]),
    PrismaModule,
    AuthModule,
    MailModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_GUARD, useClass: ThrottlerGuard }, // FIX: activates throttling globally
  ],
})
export class AppModule {}
