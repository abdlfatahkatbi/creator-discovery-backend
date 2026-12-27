import { AdvertiserType, Currency } from '../generated/prisma/enums';

// What the owner sees when they read their own profile. Deliberately leaves
// out userId (the client already knows who it is) and createdAt/updatedAt
// (not needed by the frontend yet) — a mapper is the one place that decides
// the public shape, so adding an internal-only field to the Prisma model
// later can't leak out by accident.
export interface AdvertiserProfileView {
  id: string;
  businessName: string;
  type: AdvertiserType;
  category: string;
  address: string;
  contactName: string;
  phone: string;
  currency: Currency;
}

export interface AdvertiserProfileRow {
  id: string;
  businessName: string;
  type: AdvertiserType;
  address: string;
  category: string;
  contactName: string;
  phone: string;
  currency: Currency;
}

export function toAdvertiserProfileView(
  profile: AdvertiserProfileRow,
): AdvertiserProfileView {
  return {
    id: profile.id,
    businessName: profile.businessName,
    type: profile.type,
    address: profile.address,
    category: profile.category,
    contactName: profile.contactName,
    phone: profile.phone,
    currency: profile.currency,
  };
}
