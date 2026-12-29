import { useState } from 'react';

import { EJournalEntryAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Button } from '@mindra-ui';

import { entryCashLineOptions, firstCashLineToEdit } from '../entry-cash-lines';
import { EditIndicatorDialog } from './edit-indicator-dialog';
import { ForbiddenDialog } from './forbidden-dialog';

import type { IEntrySlotProps } from '@/features/journal-book';

/**
 * "Sửa chỉ tiêu" at the head of the card "Lưu chuyển tiền" of an entry (FIN-13 UC 4.14 bước 8,
 * Figma 1475:263004): the same box as a row of "Dòng tiền". The server offers it
 * (`EDIT_CASH_FLOW`) to who may post, on a posted entry of an open period; on a reversal, only once
 * it has a cash line of its own: the others follow the entry it turns around.
 */
export const CashFlowEditButton = ({ entry }: IEntrySlotProps) => {
  const { t } = useTranslation('cashFlow');
  const [lineId, setLineId] = useState<string | null>(null);
  const [isForbiddenOpen, setIsForbiddenOpen] = useState(false);

  if (!entry.allowedActions.includes(EJournalEntryAction.EditCashFlow)) return null;

  const options = entryCashLineOptions(entry, t);
  const close = (): void => setLineId(null);

  return (
    <>
      <Button onClick={() => setLineId(firstCashLineToEdit(entry))} size="sm" variant="outline">
        {t('edit.open')}
      </Button>
      <EditIndicatorDialog
        lineChoice={options.length > 1 ? { options, onChange: setLineId } : undefined}
        lineId={lineId}
        onClose={close}
        onForbidden={() => {
          close();
          setIsForbiddenOpen(true);
        }}
      />
      <ForbiddenDialog isOpen={isForbiddenOpen} onClose={() => setIsForbiddenOpen(false)} />
    </>
  );
};
