import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { Category } from '../generated/prisma/enums';
import { PrismaService } from '../prisma/prisma.service';
import { Paginated, PaginationQueryDto } from '../common/dto/pagination.dto';
import { UpdateCreatorProfileDto } from './dto/update-creator-profile.dto';
import { DiscoveryQueryDto } from './dto/discovery-query.dto';
import {
  CreatorProfileRow,
  CreatorProfileView,
  toCreatorProfileView,
} from './creator-profiles.mapper';

const PROFILE_INCLUDE = {
  socialAccounts: {
    select: { platform: true, url: true, followersCount: true },
    orderBy: { createdAt: 'asc' as const },
  },
};

// Discovery lists never expose accounts that are still pending review.
const VISIBLE_ONLY = { verificationStatus: 'APPROVED' as const };

@Injectable()
export class CreatorProfilesService {
  constructor(private readonly prisma: PrismaService) {}

  async findMine(userId: string) {
    const profile = await this.prisma.creatorProfile.findUnique({
      where: { userId },
      include: PROFILE_INCLUDE,
    });

    if (!profile) {
      throw new NotFoundException({
        code: 'CREATOR_PROFILE_NOT_FOUND',
        message: 'Creator profile not found',
      });
    }

    // The owner always sees their own contact details.
    return toCreatorProfileView(profile, true);
  }

  async upsertMine(userId: string, dto: UpdateCreatorProfileDto) {
    const categories = this.normaliseCategories(dto.categories);
    const accounts = this.normaliseAccounts(dto.socialAccounts);

    const data = {
      displayName: dto.displayName,
      avatarUrl: dto.avatarUrl,
      bio: dto.bio,
      country: dto.country,
      city: dto.city,
      ...(categories ? { categories } : {}),
    };

    const profileId = await this.prisma.$transaction(async (tx) => {
      const profile = await tx.creatorProfile.upsert({
        where: { userId },
        create: { userId, ...data },
        update: data,
      });

      // Replace semantics: the array sent is the creator's final set.
      if (accounts) {
        await tx.creatorSocialAccount.deleteMany({
          where: { creatorProfileId: profile.id },
        });
        if (accounts.length > 0) {
          await tx.creatorSocialAccount.createMany({
            data: accounts.map((account) => ({
              creatorProfileId: profile.id,
              platform: account.platform,
              url: account.url,
              followersCount: account.followersCount,
            })),
          });
        }
      }

      return profile.id;
    });

    const saved = await this.prisma.creatorProfile.findUniqueOrThrow({
      where: { id: profileId },
      include: PROFILE_INCLUDE,
    });

    return toCreatorProfileView(saved, true);
  }

  async discover(query: DiscoveryQueryDto, viewerUnlockedIds: string[] = []) {
    const where = this.buildWhere(query);

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.creatorProfile.findMany({
        where,
        include: PROFILE_INCLUDE,
        skip: query.skip,
        take: query.take,
        orderBy: this.buildOrderBy(query),
      }),
      this.prisma.creatorProfile.count({ where }),
    ]);

    const data = rows.map((row) =>
      toCreatorProfileView(row, viewerUnlockedIds.includes(row.id)),
    );

    return new Paginated<CreatorProfileView>(data, query.buildMeta(total));
  }

  async findOne(profileId: string, unlocked = false) {
    const profile = await this.prisma.creatorProfile.findFirst({
      where: { id: profileId, ...VISIBLE_ONLY },
      include: PROFILE_INCLUDE,
    });

    if (!profile) {
      throw new NotFoundException({
        code: 'CREATOR_PROFILE_NOT_FOUND',
        message: 'Creator profile not found',
      });
    }

    return toCreatorProfileView(profile, unlocked);
  }

  private buildWhere(query: DiscoveryQueryDto): Prisma.CreatorProfileWhereInput {
    const where: Prisma.CreatorProfileWhereInput = { ...VISIBLE_ONLY };

    if (query.category) {
      where.categories = { has: query.category };
    }
    if (query.country) {
      where.country = { equals: query.country, mode: 'insensitive' };
    }
    if (query.city) {
      where.city = { equals: query.city, mode: 'insensitive' };
    }
    if (query.search) {
      where.bio = { contains: query.search, mode: 'insensitive' };
    }

    // Followers and platform filters live on the joined accounts table.
    if (query.platform || query.minFollowers !== undefined || query.maxFollowers !== undefined) {
      where.socialAccounts = {
        some: {
          ...(query.platform ? { platform: query.platform } : {}),
          ...(query.minFollowers !== undefined || query.maxFollowers !== undefined
            ? {
                followersCount: {
                  ...(query.minFollowers !== undefined
                    ? { gte: query.minFollowers }
                    : {}),
                  ...(query.maxFollowers !== undefined
                    ? { lte: query.maxFollowers }
                    : {}),
                },
              }
            : {}),
        },
      };
    }

    return where;
  }

  private buildOrderBy(
    query: DiscoveryQueryDto,
  ): Prisma.CreatorProfileOrderByWithRelationInput {
    if (query.sortBy === 'followers') {
      return { socialAccounts: { _count: 'desc' } };
    }
    return { createdAt: 'desc' };
  }

  private normaliseCategories(
    categories: UpdateCreatorProfileDto['categories'],
  ): Category[] | undefined {
    if (!categories) {
      return undefined;
    }
    const unique = [...new Set(categories)];
    if (unique.length !== categories.length) {
      throw new BadRequestException({
        code: 'CREATOR_DUPLICATE_CATEGORIES',
        message: 'Categories must not be repeated',
      });
    }
    return unique;
  }

  private normaliseAccounts(accounts: UpdateCreatorProfileDto['socialAccounts']) {
    if (!accounts) {
      return undefined;
    }
    const platforms = accounts.map((account) => account.platform);
    if (new Set(platforms).size !== platforms.length) {
      throw new BadRequestException({
        code: 'CREATOR_DUPLICATE_PLATFORMS',
        message: 'Only one account per platform is allowed',
      });
    }
    return accounts;
  }
}

// Re-exported for controllers that need the pagination type.
export type { PaginationQueryDto };
export type { CreatorProfileRow };
