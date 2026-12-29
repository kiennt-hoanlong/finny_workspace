import { ECatalogStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useOpenDialog } from '@/lib';
import { useToast } from '@mindra-ui';

import { useReactivateVoucherTypeMutation, useSelectedVoucherType } from './hooks';
import { useVoucherTypeErrorText } from './use-voucher-type-error-text';
import { getRowAfterRemoval } from './voucher-type-view';

import type { IVoucherType } from '@finny/shared';

export interface IVoucherTypeListDialog {
  kind: 'deactivate' | 'delete' | 'systemDeactivate' | 'systemDelete' | 'usedDelete';
  type: IVoucherType;
}

export type TVoucherTypeListAction = 'deactivate' | 'reactivate' | 'delete';

/**
 * The presses of the list and what each write leaves (QT-93 a to c): the dialog closes, the
 * sentence of Bảng 3.2 dòng 9 shows in the corner for 5 seconds, the filters stay but for a
 * status that would hide the row, the row is selected, or the row above once it is deleted. Phiếu kế toán answers 3f and a used type Xóa 2a
 * without a request.
 */
export const useVoucherTypeListActions = (rows: IVoucherType[]) => {
  const { t } = useTranslation('voucherType');
  const { showToast } = useToast();
  const errorText = useVoucherTypeErrorText();
  const { select, selectMoved } = useSelectedVoucherType();
  const opened = useOpenDialog<IVoucherTypeListDialog>();
  const { dialog } = opened;

  const reactivate = useReactivateVoucherTypeMutation((saved) => {
    showToast(t('notice.reactivated', { code: saved.code }));
    if (opened.isClear()) selectMoved(saved);
  });

  const handleAction = (action: TVoucherTypeListAction, type: IVoucherType): void => {
    if (action === 'reactivate') {
      // "Dùng lại" asks nothing; a refusal shows in the corner, in red.
      reactivate.mutate(
        { id: type.id, expectedUpdatedAt: type.updatedAt },
        { onError: (error) => showToast(errorText(error), 'destructive') },
      );
      return;
    }
    if (type.isSystem) {
      opened.open({ kind: action === 'delete' ? 'systemDelete' : 'systemDeactivate', type });
      return;
    }
    // Xóa 2a is decided before the question (flowchart of 4.10): a used type is never asked.
    if (action === 'delete' && type.isUsed) {
      opened.open({ kind: 'usedDelete', type });
      return;
    }
    opened.open({ kind: action, type });
  };

  const handleDone = (): void => {
    if (dialog === null) return;
    const { kind, type } = dialog;
    const isDeleted = kind === 'delete';
    showToast(t(isDeleted ? 'notice.deleted' : 'notice.deactivated', { code: type.code }));
    if (!opened.finish()) return;
    if (isDeleted) {
      select(
        getRowAfterRemoval(
          rows.map(({ id }) => id),
          type.id,
        ),
      );
    } else {
      selectMoved({ ...type, status: ECatalogStatus.Inactive });
    }
  };

  return {
    dialog,
    close: opened.close,
    handleAction,
    handleDone,
    isBusy: reactivate.isPending,
  };
};

export type TVoucherTypeListActions = ReturnType<typeof useVoucherTypeListActions>;
