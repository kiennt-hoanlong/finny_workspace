import enCommon from './locales/en/common.json';
import enPartner from './locales/en/partner.json';
import viCommon from './locales/vi/common.json';
import viPartner from './locales/vi/partner.json';

import type { TLocale, TLocaleResources } from './config';

export const RESOURCES: Record<TLocale, TLocaleResources> = {
  vi: { common: viCommon, partner: viPartner },
  en: { common: enCommon, partner: enPartner },
};
