import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { hasErrorCode } from '@/lib';

import { findApplyErrorText, findPolicyErrorText } from './policy-error-text';

type TErrorText = typeof findPolicyErrorText;

const usePolicyErrorWords = (findText: TErrorText): ((error: unknown) => string) => {
  const { t } = useTranslation('accountingPolicy');
  const { t: tCommon } = useTranslation('common');
  const { t: tAccount } = useTranslation('account');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  return (error) =>
    hasErrorCode(error, EApiErrorCode.CompanyInactive)
      ? tAccount('error.companyInactive', { company })
      : findText(error, t, tCommon);
};

/**
 * The sentence of a refusal on "Chính sách kế toán". An inactive company is named (MSG-CHUNG-08):
 * the refusal does not name it, the session does.
 */
export const usePolicyErrorText = (): ((error: unknown) => string) =>
  usePolicyErrorWords(findPolicyErrorText);

/** The same for "Áp dụng cho năm", which also tells a failure half way (MSG-CHUNG-36). */
export const useApplyErrorText = (): ((error: unknown) => string) =>
  usePolicyErrorWords(findApplyErrorText);
