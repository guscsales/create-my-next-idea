import { cache } from 'react';
import type { DictionariesLoaders } from '@/packages/plugins/i18n';
import { loadDictionary } from '@/packages/plugins/i18n/server';

export const dictionariesLoaders: DictionariesLoaders = {
  en: () => import('./dictionaries/en.json').then((m) => m.default)
};

export const getI18n = cache(() =>
  loadDictionary(dictionariesLoaders, 'admin')
);
