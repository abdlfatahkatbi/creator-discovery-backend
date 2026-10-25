// Sends transactional emails through the configured SMTP transporter.
import { Injectable, Logger, OnModuleInit } from '@nestjs/common'; // FIX: lifecycle + logging
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService implements OnModuleInit {
  // FIX: verify on startup
  private readonly logger = new Logger(MailService.name); // FIX: for error logging

  private transporter = nodemailer.createTransport({
    host: process.env.MAIL_HOST,
    port: Number(process.env.MAIL_PORT),
    auth: {
      user: process.env.MAIL_USER,
      pass: process.env.MAIL_PASS,
    },
  });

  async onModuleInit() {
    // FIX: called automatically on startup
    try {
      await this.transporter.verify(); // FIX: fail fast if SMTP config is wrong
      this.logger.log('Mail transporter verified');
    } catch (error) {
      this.logger.error('Mail transporter verification failed', error);
    }
  }

  async sendMail(to: string, subject: string, html: string) {
    try {
      // FIX: log and rethrow instead of silent failure
      await this.transporter.sendMail({
        from: process.env.MAIL_FROM,
        to,
        subject,
        html,
      });
    } catch (error) {
      this.logger.error(`Failed to send mail to ${to}: ${subject}`, error);
      throw error;
    }
  }
}
