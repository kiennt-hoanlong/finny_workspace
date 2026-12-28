import { APP_PATHS, POLICY_CHOICES_TAB } from '@/constants';

export const ACCOUNTING_POLICIES_PATH = APP_PATHS.accountingPolicies;

/** The two tabs of "Chính sách kế toán" (Figma 383:927), kept in the URL. */
export const EPolicyTab = {
  Regulations: 'regulations',
  Choices: POLICY_CHOICES_TAB,
} as const;

export type TPolicyTab = (typeof EPolicyTab)[keyof typeof EPolicyTab];

/** The regulation marked on the list after a save (QT-93 a). */
export const SELECTED_REGULATION_PARAM = 'regulation';
