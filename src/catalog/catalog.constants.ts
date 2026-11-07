import { Category, Platform } from '../generated/prisma/enums';

export type Lang = 'ar' | 'en';

export interface CatalogItem {
  value: string;
  label: string;
}

interface Labels {
  ar: string;
  en: string;
}

// Arabic is the default site language, so every entry must have both labels.
const CATEGORY_LABELS: Record<Category, Labels> = {
  [Category.HOME_FURNITURE]: { ar: 'أثاث منزلي', en: 'Home Furniture' },
  [Category.BEAUTY]: { ar: 'جمال', en: 'Beauty' },
  [Category.HEALTH_WELLNESS]: { ar: 'الطب والصحة', en: 'Health & Medicine' },
  [Category.TECHNOLOGY]: { ar: 'تقنية', en: 'Technology' },
  [Category.INTERIOR_DESIGN]: { ar: 'تصميم داخلي', en: 'Interior Design' },
  [Category.REAL_ESTATE]: { ar: 'عقارات', en: 'Real Estate' },
  [Category.ART_DESIGN]: { ar: 'فنون وتصميم', en: 'Art & Design' },
  [Category.AUTOMOTIVE]: { ar: 'سيارات', en: 'Automotive' },
  [Category.FASHION]: { ar: 'أزياء', en: 'Fashion' },
  [Category.FITNESS]: { ar: 'لياقة بدنية', en: 'Fitness' },
  [Category.ENTERTAINMENT]: { ar: 'ترفيه', en: 'Entertainment' },
  [Category.TRAVEL]: { ar: 'سفر', en: 'Travel' },
  [Category.FOOD_COOKING]: { ar: 'طعام وطبخ', en: 'Food & Cooking' },
  [Category.CONSTRUCTION]: { ar: 'إنشاءات', en: 'Construction' },
  [Category.KIDS_PARENTING]: { ar: 'أطفال وأمومة', en: 'Kids & Parenting' },
  [Category.EDUCATION]: { ar: 'تعليم', en: 'Education' },
  [Category.LIFESTYLE]: { ar: 'أسلوب حياة', en: 'Lifestyle' },
  [Category.SOCIETY]: { ar: 'مجتمع', en: 'Society' },
  [Category.SPORT]: { ar: 'رياضة', en: 'Sport' },
  [Category.BUSINESS_FINANCE]: { ar: 'أعمال ومالية', en: 'Business & Finance' },
};

const PLATFORM_LABELS: Record<Platform, Labels> = {
  [Platform.FACEBOOK]: { ar: 'فيسبوك', en: 'Facebook' },
  [Platform.INSTAGRAM]: { ar: 'إنستغرام', en: 'Instagram' },
  [Platform.TIKTOK]: { ar: 'تيك توك', en: 'TikTok' },
  [Platform.YOUTUBE]: { ar: 'يوتيوب', en: 'YouTube' },
};

function toItems<T extends string>(
  labels: Record<T, Labels>,
  lang: Lang,
): CatalogItem[] {
  return (Object.keys(labels) as T[]).map((value) => ({
    value,
    label: labels[value][lang],
  }));
}

export function getCategories(lang: Lang): CatalogItem[] {
  return toItems(CATEGORY_LABELS, lang);
}

export function getPlatforms(lang: Lang): CatalogItem[] {
  return toItems(PLATFORM_LABELS, lang);
}
