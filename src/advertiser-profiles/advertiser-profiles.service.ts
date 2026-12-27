import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateAdvertiserProfileDto } from './dto/update-advertiser-profile.dto';
import {
  AdvertiserProfileView,
  toAdvertiserProfileView,
} from './advertiser-profiles.mapper';

// Fields the schema requires as NOT NULL. A row can only ever be created with
// all of them present — see upsertMine() below.
const REQUIRED_ON_CREATE = [
  'businessName',
  'address',
  'type',
  'category',
  'contactName',
  'phone',
] as const;

@Injectable()
export class AdvertiserProfilesService {
  constructor(private readonly prisma: PrismaService) {}

  async findMine(userId: string): Promise<AdvertiserProfileView> {
    const profile = await this.prisma.advertiserProfile.findUnique({
      where: { userId },
    });

    if (!profile) {
      // Deliberately a 404, not an empty object: the frontend uses this to
      // know the advertiser hasn't completed their profile yet (a
      // precondition for unlocking creators later).
      throw new NotFoundException({
        code: 'ADVERTISER_PROFILE_NOT_FOUND',
        message: 'Advertiser profile not found',
      });
    }

    return toAdvertiserProfileView(profile);
  }

  async upsertMine(
    userId: string,
    dto: UpdateAdvertiserProfileDto,
  ): Promise<AdvertiserProfileView> {
    const existing = await this.prisma.advertiserProfile.findUnique({
      where: { userId },
    });

    if (!existing) {
      this.assertCompleteForCreate(dto);

      const created = await this.prisma.advertiserProfile.create({
        data: {
          userId,
          businessName: dto.businessName!,
          type: dto.type!,
          category: dto.category!,
          address: dto.address!,
          contactName: dto.contactName!,
          phone: dto.phone!,
        },
      });

      return toAdvertiserProfileView(created);
    }

    // Partial update: only the fields actually sent are touched.
    const updated = await this.prisma.advertiserProfile.update({
      where: { userId },
      data: {
        ...(dto.businessName !== undefined && {
          businessName: dto.businessName,
        }),
        ...(dto.type !== undefined && { type: dto.type }),
        ...(dto.category !== undefined && { category: dto.category }),
        ...(dto.address !== undefined && { address: dto.address }),
        ...(dto.contactName !== undefined && { contactName: dto.contactName }),
        ...(dto.phone !== undefined && { phone: dto.phone }),
      },
    });

    return toAdvertiserProfileView(updated);
  }

  // On the very first PATCH there is no row yet, so every NOT NULL column
  // must be supplied together — otherwise Prisma would reject the create
  // with a raw database error instead of a clean API one.
  private assertCompleteForCreate(dto: UpdateAdvertiserProfileDto): void {
    const missing = REQUIRED_ON_CREATE.filter(
      (field) => dto[field] === undefined,
    );

    if (missing.length > 0) {
      throw new BadRequestException({
        code: 'ADVERTISER_PROFILE_INCOMPLETE',
        message: `All fields are required to create your advertiser profile for the first time. Missing: ${missing.join(', ')}`,
      });
    }
  }
}
