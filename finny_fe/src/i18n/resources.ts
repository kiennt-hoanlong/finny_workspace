import enAccessReview from './locales/en/access-review.json';
import enCommon from './locales/en/common.json';
import enCompany from './locales/en/company.json';
import enDepartment from './locales/en/department.json';
import enPartner from './locales/en/partner.json';
import enProfile from './locales/en/profile.json';
import enRole from './locales/en/role.json';
import enUser from './locales/en/user.json';
import viAccessReview from './locales/vi/access-review.json';
import viCommon from './locales/vi/common.json';
import viCompany from './locales/vi/company.json';
import viDepartment from './locales/vi/department.json';
import viPartner from './locales/vi/partner.json';
import viProfile from './locales/vi/profile.json';
import viRole from './locales/vi/role.json';
import viUser from './locales/vi/user.json';

import type { TLocale, TLocaleResources } from './config';

export const RESOURCES: Record<TLocale, TLocaleResources> = {
  vi: {
    common: viCommon,
    partner: viPartner,
    profile: viProfile,
    user: viUser,
    company: viCompany,
    department: viDepartment,
    role: viRole,
    accessReview: viAccessReview,
  },
  en: {
    common: enCommon,
    partner: enPartner,
    profile: enProfile,
    user: enUser,
    company: enCompany,
    department: enDepartment,
    role: enRole,
    accessReview: enAccessReview,
  },
};
