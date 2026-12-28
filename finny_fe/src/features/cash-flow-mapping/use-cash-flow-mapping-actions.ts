import { useTranslation } from 'react-i18next';

import { useOpenDialog } from '@/lib';
import { useToast } from '@mindra-ui';

import {
  composeMappingName,
  composeTargetText,
  getFiltersShowing,
  getMappingParts,
  getRowAfterRemoval,
} from './cash-flow-mapping-view';
import { SELECTED_MAPPING_PARAM } from './config';
import { useMappingPageParams } from './hooks';

import type { ICashFlowMapping } from '@finny/shared';

/** The dialog a press on the list opened; `row` is `null` for "Thêm dòng". */
export type TMappingDialog =
  { kind: 'form'; row: ICashFlowMapping | null } | { kind: 'delete'; row: ICashFlowMapping };

/**
 * The presses of the list and what each write leaves (QT-93 a to c): the dialog closes, the sentence
 * shows in the corner, and the row saved is selected and in sight, or the row above the deleted one.
 */
export const useCashFlowMappingActions = (rows: readonly ICashFlowMapping[]) => {
  const { t } = useTranslation('cashFlowMapping');
  const { showToast } = useToast();
  const [params, setParams] = useMappingPageParams();
  const opened = useOpenDialog<TMappingDialog>();

  /** Tells what was done; whether the list may show it, no other dialog being open. */
  const finish = (
    notice: 'notice.added' | 'notice.saved' | 'notice.deleted',
    row: ICashFlowMapping,
  ): boolean => {
    showToast(
      t(notice, {
        row: composeMappingName(t, getMappingParts(row)),
        target: composeTargetText(t, row),
      }),
    );
    return opened.finish();
  };

  return {
    dialog: opened.dialog,
    open: opened.open,
    close: opened.close,
    finishSave: (saved: ICashFlowMapping, isNew: boolean): void => {
      if (!finish(isNew ? 'notice.added' : 'notice.saved', saved)) return;
      void setParams({
        ...getFiltersShowing(saved, params),
        page: null,
        [SELECTED_MAPPING_PARAM]: saved.id,
      });
    },
    finishDelete: (row: ICashFlowMapping): void => {
      if (!finish('notice.deleted', row)) return;
      void setParams({ page: null, [SELECTED_MAPPING_PARAM]: getRowAfterRemoval(rows, row.id) });
    },
  };
};

export type TCashFlowMappingActions = ReturnType<typeof useCashFlowMappingActions>;
