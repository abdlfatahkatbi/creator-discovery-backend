const LABELS: Record<string, string> = {
  SALES: 'زيادة مبيعات',
  AWARENESS: 'تعريف بالمحل',
  OPENING: 'افتتاح',
  OFFER: 'عرض أو تنزيلات',
  MEN: 'رجال',
  WOMEN: 'نساء',
  KIDS: 'أطفال',
  YOUTH: 'شباب',
  FAMILIES: 'عائلات',
  ANY: 'اختاروا إلي',
  USD: 'دولار',
  SYP: 'ليرة سورية جديدة',
  ONE_WEEK: 'خلال أسبوع',
  TWO_WEEKS: 'خلال أسبوعين',
  ONE_MONTH: 'خلال شهر',
  FLEXIBLE: 'مو مستعجل',
  COMPANY: 'شركة',
  BRAND: 'براند',
  AGENCY: 'وكالة',
  STORE: 'محل',
  INDIVIDUAL: 'فرد',
};

export const label = (code: string) => LABELS[code] ?? code;

export interface AdvertisingRequestRow {
  id: string;
  status: string;
  createdAt: Date;
  businessInformation: string;
  contactInformation: string;
  productOrService: string;
  objective: string;
  targetAudience: string[];
  preferredPlatforms: string[];
  preferredCountry: string;
  preferredCity: string;
  budgetAmount: { toString(): string };
  budgetCurrency: string;
  expectedTimeline: string;
  additionalRequirements: string | null;
}

export function buildRequestMessage(row: AdvertisingRequestRow): string {
  return [
    `طلب إعلان جديد رقم: ${row.id}`,
    `الشركة: ${row.businessInformation}`,
    `التواصل: ${row.contactInformation}`,
    `الإعلان عن: ${row.productOrService}`,
    `الهدف: ${label(row.objective)}`,
    `الزبائن: ${row.targetAudience.map(label).join('، ')}`,
    `المنصات: ${row.preferredPlatforms.map(label).join('، ')}`,
    `المكان: ${row.preferredCountry} - ${row.preferredCity}`,
    `الميزانية: ${row.budgetAmount.toString()} ${label(row.budgetCurrency)}`,
    `الموعد: ${label(row.expectedTimeline)}`,
    `التفاصيل: ${row.additionalRequirements ?? ''}`,
  ].join('\n');
}

export function toAdvertisingRequestView(
  row: AdvertisingRequestRow,
  whatsappNumber: string | undefined,
) {
  return {
    id: row.id,
    status: row.status,
    createdAt: row.createdAt,
    whatsappUrl: whatsappNumber
      ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(buildRequestMessage(row))}`
      : null,
  };
}
