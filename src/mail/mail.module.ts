// Provides MailService for sending transactional emails to other modules.
import { Global, Module } from '@nestjs/common'; // FIX: Global
import { MailService } from './mail.service';

@Global() // FIX: available everywhere without repeated imports
@Module({
  providers: [MailService],
  exports: [MailService],
})
export class MailModule {}
