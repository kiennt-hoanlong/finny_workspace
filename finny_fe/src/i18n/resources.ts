import enCommon from './locales/en/common.json';
import enPartner from './locales/en/partner.json';
import enProfile from './locales/en/profile.json';
import viCommon from './locales/vi/common.json';
import viPartner from './locales/vi/partner.json';
import viProfile from './locales/vi/profile.json';

import type { TLocale, TLocaleResources } from './config';

export const RESOURCES: Record<TLocale, TLocaleResources> = {
  vi: { common: viCommon, partner: viPartner, profile: viProfile },
  en: { common: enCommon, partner: enPartner, profile: enProfile },
};
