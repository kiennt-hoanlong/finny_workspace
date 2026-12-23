import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';

import type { EApprovalRequestKind } from '@finny/shared';

/**
 * What the send dialog says the change is, as the request will name it (Figma 739:23614):
 * "Thêm nguồn tiền TCB-HL của Hoàn Long". The company is the working one.
 */
export const useSendSummary = (): ((kind: EApprovalRequestKind, label: string) => string) => {
  const { t } = useTranslation('approval');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  return (kind, label) => t('send.summary', { kind: t(`kind.${kind}`), label, company });
};
