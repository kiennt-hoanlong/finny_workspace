import { useTranslation } from 'react-i18next';

import { formatVnDateTime } from '@/lib';
import { Callout } from '@mindra-ui';

import type { IEmployeeDetail } from '@finny/shared';

/**
 * "Chờ xác nhận: đổi tài khoản nhận lương" (Đ1a, Figma 736:295904), with the kind of the request.
 * Nobody withdraws or sends a request here (2b): its owner does on "Hồ sơ của tôi".
 */
export const PendingRequestCallout = ({ employee }: { employee: IEmployeeDetail }) => {
  const { t } = useTranslation('employee');
  const pending = employee.pendingRequest;
  if (!pending) return null;
  const sent = {
    name: pending.submittedBy,
    time: formatVnDateTime(new Date(pending.submittedAt)),
  };

  return (
    <Callout title={t('pending.title', { kind: t(`pending.kind.${pending.kind}`) })} tone="info">
      {/* A request sent before TASK-1353 has no confirmer role: the substitute decides it. */}
      {pending.confirmerRole
        ? t('pending.detail', { ...sent, role: t(`confirmerRole.${pending.confirmerRole}`) })
        : t('pending.detailNoRole', sent)}
    </Callout>
  );
};
