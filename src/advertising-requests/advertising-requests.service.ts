import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { CreateAdvertisingRequestDto } from './dto/create-advertising-request.dto';
import {
  AdvertisingRequestRow,
  buildRequestMessage,
  toAdvertisingRequestView,
  label,
} from './advertising-requests.mapper';

@Injectable()
export class AdvertisingRequestsService {
  private readonly logger = new Logger(AdvertisingRequestsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
  ) {}

  async create(userId: string, dto: CreateAdvertisingRequestDto) {
    const profile = await this.prisma.advertiserProfile.findUnique({
      where: { userId },
    });

    if (!profile) {
      throw new ForbiddenException({
        code: 'ADVERTISER_PROFILE_INCOMPLETE',
        message: 'Complete your advertiser profile before sending a request',
      });
    }

    const request = await this.prisma.advertisingRequest.create({
      data: {
        advertiserUserId: userId,
        businessInformation: `${profile.businessName} - ${profile.category} - ${label(profile.type)} - ${profile.address}`,
        contactInformation: `${profile.contactName} - ${profile.phone}`,
        productOrService: dto.productOrService,
        objective: dto.objective,
        targetAudience: dto.targetAudience,
        preferredPlatforms: dto.preferredPlatforms,
        preferredCountry: dto.preferredCountry,
        preferredCity: dto.preferredCity,
        budgetAmount: dto.budgetAmount,
        budgetCurrency: dto.budgetCurrency,
        expectedTimeline: dto.expectedTimeline,
        additionalRequirements: dto.additionalRequirements,
      },
    });

    void this.notifyAdmins(request);

    return toAdvertisingRequestView(request, process.env.ADMIN_WHATSAPP_NUMBER);
  }

  private async notifyAdmins(request: AdvertisingRequestRow): Promise<void> {
    const to = process.env.ADMIN_NOTIFY_EMAIL;
    if (!to) return;

    const html = `<pre dir="rtl">${escapeHtml(buildRequestMessage(request))}</pre>`;

    try {
      await this.mail.sendMail(to, 'طلب إعلان جديد', html);
    } catch {
      this.logger.error(`Notification email failed for request ${request.id}`);
    }
  }
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}
