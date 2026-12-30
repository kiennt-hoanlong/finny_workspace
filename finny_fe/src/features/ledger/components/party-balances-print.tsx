import { useTranslation } from 'react-i18next';

import { BookPrintButton } from '@/features/journal-book';

import { usePartyBalancesPrint } from '../hooks';
import { getPartyRowKey, getPartyText } from '../party-texts';
import { BalancesPrintSheet } from './balances-print-sheet';

import type { IPartyBalanceQuery } from '@finny/shared';

interface IPartyBalancesPrintButtonProps {
  /** The table on screen; `null` while there is none. */
  query: IPartyBalanceQuery | null;
}

/**
 * "In" of "Số dư theo đối tượng" (UC 4.8 bước 7; the button in Figma 3424:606158), for View of FIN-13:
 * the rows of the screen, where the employees are one row for a reader who may not see pay (QT-59 d).
 */
export const PartyBalancesPrintButton = ({ query }: IPartyBalancesPrintButtonProps) => {
  const { t } = useTranslation('ledger');
  const { start, isPending, ready, finish } = usePartyBalancesPrint();
  const balances = ready?.print.balances;

  return (
    <>
      <BookPrintButton
        isDisabled={query === null}
        isPending={isPending}
        onPrint={() => query && start(query)}
      />
      {ready && balances ? (
        <BalancesPrintSheet
          mark={t('partyBalances.title')}
          nameColumns={[{ label: t('column.party'), type: 'text' }]}
          onDone={finish}
          print={ready.print}
          range={balances.range}
          total={balances.total}
          version={ready.input.version}
          rows={balances.rows.map((row) => ({
            id: getPartyRowKey(row),
            names: [getPartyText(row, t)],
            figures: row,
          }))}
          title={t('partyBalances.cardTitle', {
            account: t('partyBalances.party', {
              code: balances.account.code,
              name: balances.account.name,
            }),
          })}
        />
      ) : null}
    </>
  );
};
