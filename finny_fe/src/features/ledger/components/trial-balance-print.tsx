import { useTranslation } from 'react-i18next';

import { BookPrintButton } from '@/features/journal-book';

import { useTrialBalancePrint } from '../hooks';
import { BalancesPrintSheet } from './balances-print-sheet';

import type { ITrialBalanceQuery } from '@finny/shared';

interface ITrialBalancePrintButtonProps {
  /** The table on screen; `null` while its periods are not in order. */
  query: ITrialBalanceQuery | null;
}

/**
 * "In" of "Bảng cân đối số phát sinh" (UC 4.8 bước 7; the button in Figma 3424:606156), for View of
 * FIN-13. Paper cannot be unfolded: every account is on it, whatever is folded on screen, with its
 * name beside its number.
 */
export const TrialBalancePrintButton = ({ query }: ITrialBalancePrintButtonProps) => {
  const { t } = useTranslation('ledger');
  const { start, isPending, ready, finish } = useTrialBalancePrint();
  const title = t('trialBalance.title');

  return (
    <>
      <BookPrintButton
        isDisabled={query === null}
        isPending={isPending}
        onPrint={() => query && start(query)}
      />
      {ready ? (
        <BalancesPrintSheet
          filters={ready.input.includeZero ? [t('print.filter.includeZero')] : []}
          mark={title}
          onDone={finish}
          print={ready.print}
          range={ready.print.balance.range}
          title={title}
          total={ready.print.balance.total}
          version={ready.input.version}
          nameColumns={[
            { label: t('column.account'), type: 'whole' },
            { label: t('column.accountName'), type: 'text' },
          ]}
          rows={ready.print.balance.rows.map((row) => ({
            id: row.account.id,
            names: [row.account.code, row.account.name],
            figures: row,
          }))}
        />
      ) : null}
    </>
  );
};
