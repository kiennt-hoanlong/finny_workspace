import { useState } from 'react';

import { useTranslation } from 'react-i18next';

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
  const [dialog, setDialog] = useState<TMappingDialog | null>(null);

  const finish = (
    notice: 'notice.added' | 'notice.saved' | 'notice.deleted',
    row: ICashFlowMapping,
  ): void => {
    setDialog(null);
    showToast(
      t(notice, {
        row: composeMappingName(t, getMappingParts(row)),
        target: composeTargetText(t, row),
      }),
    );
  };

  return {
    dialog,
    open: setDialog,
    close: () => setDialog(null),
    finishSave: (saved: ICashFlowMapping, isNew: boolean): void => {
      finish(isNew ? 'notice.added' : 'notice.saved', saved);
      void setParams({
        ...getFiltersShowing(saved, params),
        page: null,
        [SELECTED_MAPPING_PARAM]: saved.id,
      });
    },
    finishDelete: (row: ICashFlowMapping): void => {
      finish('notice.deleted', row);
      void setParams({ page: null, [SELECTED_MAPPING_PARAM]: getRowAfterRemoval(rows, row.id) });
    },
  };
};

export type TCashFlowMappingActions = ReturnType<typeof useCashFlowMappingActions>;
