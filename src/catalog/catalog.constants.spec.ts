import 'reflect-metadata';
import { Category, Platform } from '../generated/prisma/enums';
import { getCategories, getPlatforms } from './catalog.constants';

describe('catalog constants', () => {
  it('returns one entry per category', () => {
    expect(getCategories('ar')).toHaveLength(Object.keys(Category).length);
  });

  it('returns one entry per platform', () => {
    expect(getPlatforms('ar')).toHaveLength(Object.keys(Platform).length);
  });

  it('labels categories in Arabic by default', () => {
    const items = getCategories('ar');

    expect(items).toContainEqual({ value: 'BEAUTY', label: 'جمال' });
    expect(items).toContainEqual({
      value: 'HEALTH_WELLNESS',
      label: 'الطب والصحة',
    });
  });

  it('labels categories in English when asked', () => {
    const items = getCategories('en');

    expect(items).toContainEqual({ value: 'BEAUTY', label: 'Beauty' });
    expect(items).toContainEqual({
      value: 'HEALTH_WELLNESS',
      label: 'Health & Medicine',
    });
  });

  it('labels platforms in both languages', () => {
    expect(getPlatforms('ar')).toContainEqual({
      value: 'INSTAGRAM',
      label: 'إنستغرام',
    });
    expect(getPlatforms('en')).toContainEqual({
      value: 'INSTAGRAM',
      label: 'Instagram',
    });
  });

  it('never returns an empty label', () => {
    for (const lang of ['ar', 'en'] as const) {
      for (const item of [...getCategories(lang), ...getPlatforms(lang)]) {
        expect(item.label.trim()).not.toBe('');
      }
    }
  });
});
