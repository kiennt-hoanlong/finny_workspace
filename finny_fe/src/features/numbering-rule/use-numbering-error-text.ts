import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { useSessionQuery } from '@/features/auth';

import { getNumberingErrorText } from './numbering-error-text';

import type { INumberingErrorText } from './numbering-error-text';

/** The sentence of a failed write on the numbering rules, for the user signed in now. */
export const useNumberingErrorText = (): ((error: unknown) => INumberingErrorText) => {
  const { t } = useTranslation('numberingRule');
  const { t: tAccount } = useTranslation('account');
  const { t: tCommon } = useTranslation('common');
  const session = useSessionQuery().data;
  const canUpdate = useWritePermission(EAuditModule.Fin02, EPermissionAction.Update);
  const context = {
    t,
    tAccount,
    tCommon,
    companyName: session?.activeCompany?.name ?? '',
    isAdministrator: session?.isAdministrator === true,
    canUpdate,
  };
  return (error) => getNumberingErrorText(error, context);
};
