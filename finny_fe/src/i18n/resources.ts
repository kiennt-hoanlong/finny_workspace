import enCommon from './locales/en/common.json';
import enPartner from './locales/en/partner.json';
import enProduct from './locales/en/product.json';
import viCommon from './locales/vi/common.json';
import viPartner from './locales/vi/partner.json';
import viProduct from './locales/vi/product.json';

import type { TLocale, TLocaleResources } from './config';

export const RESOURCES: Record<TLocale, TLocaleResources> = {
  vi: { common: viCommon, product: viProduct, partner: viPartner },
  en: { common: enCommon, product: enProduct, partner: enPartner },
};
