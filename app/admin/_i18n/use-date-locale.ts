'use client';

import type { Locale } from 'date-fns';
import { useI18n } from '@/packages/plugins/i18n';
import { getDateLocale } from './date-locale';

export function useDateLocale(): Locale {
  const { locale } = useI18n();
  return getDateLocale(locale);
}
