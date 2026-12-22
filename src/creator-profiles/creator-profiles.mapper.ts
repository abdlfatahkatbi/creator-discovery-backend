import { Category, Platform } from '../generated/prisma/enums';

export interface SocialAccountView {
  platform: Platform;
  url?: string;
  followersCount: number | null;
}

export interface CreatorProfileView {
  id: string;
  displayName: string | null;
  avatarUrl: string | null;
  bio: string | null;
  country: string | null;
  city: string | null;
  categories: Category[];
  socialAccounts: SocialAccountView[];
  verificationStatus?: string;
  unlocked: boolean;
}

interface SocialAccountRow {
  platform: Platform;
  url: string;
  followersCount: number | null;
}

export interface CreatorProfileRow {
  id: string;
  displayName: string | null;
  avatarUrl: string | null;
  bio: string | null;
  country: string | null;
  city: string | null;
  categories: Category[];
  socialAccounts: SocialAccountRow[];
  verificationStatus?: string;
}

// Contact details (avatar and social URLs) are the paid product: they are only
// included once an advertiser holds an unlock for this creator.
export function toCreatorProfileView(
  profile: CreatorProfileRow,
  unlocked: boolean,
): CreatorProfileView {
  return {
    id: profile.id,
    displayName: unlocked ? profile.displayName : null,
    avatarUrl: unlocked ? profile.avatarUrl : null,
    bio: unlocked ? profile.bio : null,
    country: profile.country,
    city: profile.city,
    categories: profile.categories,
    socialAccounts: profile.socialAccounts.map((account) => ({
      platform: account.platform,
      followersCount: account.followersCount,
      ...(unlocked ? { url: account.url } : {}),
    })),
    unlocked,
    ...(profile.verificationStatus
      ? { verificationStatus: profile.verificationStatus }
      : {}),
  };
}
