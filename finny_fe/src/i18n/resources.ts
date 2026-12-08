import enCommon from './locales/en/common.json';
import enProduct from './locales/en/product.json';
import viCommon from './locales/vi/common.json';
import viProduct from './locales/vi/product.json';

import type { TLocale, TLocaleResources } from './config';

export const RESOURCES: Record<TLocale, TLocaleResources> = {
  vi: { common: viCommon, product: viProduct },
  en: { common: enCommon, product: enProduct },
};
