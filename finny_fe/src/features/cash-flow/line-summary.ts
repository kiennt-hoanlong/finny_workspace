import {
  ECashFlowAssignmentBasis,
  ECashFlowClassification,
  ECashFlowDirection,
  ECashFlowIndicatorSource,
} from '@finny/shared';

import { formatVnd, formatVnDateTime } from '@/lib';

import { formatCodedName } from './format';

import type { ICashFlowLineDetail } from '@finny/shared';
import type { TFunction } from 'i18next';

/** "BT-2027-00014 · Tiền ra 5.000.000 đ · Có 1121, đối ứng 121": the whole group (chốt 6b V7). */
export const describeCashLine = (detail: ICashFlowLineDetail, t: TFunction): string =>
  t(detail.direction === ECashFlowDirection.In ? 'cashFlow:edit.lineIn' : 'cashFlow:edit.lineOut', {
    entry: detail.entry.entryNumber,
    amount: formatVnd(detail.group.amount, t),
    account: detail.cashAccount.code,
    contra: detail.contraAccountText,
  });

/** Why the line has its indicator: who changed it, else what the system matched (chốt 6b A4, B2). */
const describeBasis = (detail: ICashFlowLineDetail, t: TFunction): string => {
  const { source, editedBy, editedAt, editReason, assignment } = detail;
  if (source === ECashFlowIndicatorSource.Accountant && editedBy && editedAt) {
    const edited = { name: editedBy.name, at: formatVnDateTime(new Date(editedAt)) };
    return editReason
      ? t('cashFlow:assignment.editedWithReason', { ...edited, reason: editReason })
      : t('cashFlow:assignment.edited', edited);
  }
  if (assignment.basis === ECashFlowAssignmentBasis.Mapping) {
    return t('cashFlow:assignment.MAPPING', { labels: assignment.mappingLabels.join(', ') });
  }
  return t(`cashFlow:assignment.${assignment.basis}`);
};

/** "02 Tiền chi trả cho người cung cấp · dòng nối 331 khớp": "Chỉ tiêu đang gắn". */
export const describeAssignment = (detail: ICashFlowLineDetail, t: TFunction): string => {
  const current =
    detail.classification === ECashFlowClassification.Classified && detail.indicator
      ? formatCodedName(detail.indicator)
      : t(`cashFlow:classification.${detail.classification}`);
  return t('cashFlow:assignment.line', { current, why: describeBasis(detail, t) });
};
