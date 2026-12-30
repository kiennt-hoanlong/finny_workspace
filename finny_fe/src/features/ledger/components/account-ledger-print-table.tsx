import { useTranslation } from 'react-i18next';

import { formatForeignAmount, formatRate, useBalanceFormat } from '@/features/journal';
import { BookPrintTable, formatBookAmount } from '@/features/journal-book';
import { formatIsoAsVnDate, formatVnNumber } from '@mindra-ui';

import {
  getClosingLabel,
  getEntryText,
  getLineText,
  getNoLinesText,
  getOpeningLabel,
} from '../ledger-texts';

import type { IAccountLedger, ILedgerLine, ISidedAmount } from '@finny/shared';

import type { IPrintColumn, IPrintRow } from '@/features/journal-book';

import type { TPartnerCodeMode } from '../search-params';

interface IAccountLedgerPrintTableProps {
  ledger: IAccountLedger;
  partnerCode: TPartnerCodeMode;
}

/**
 * The columns and the rows a ledger has on screen (Mẫu S03b-DN), on paper. As on the print of "Sổ
 * Nhật ký chung", how an entry stands in the MISA version stays on screen.
 */
export const AccountLedgerPrintTable = ({ ledger, partnerCode }: IAccountLedgerPrintTableProps) => {
  const { t } = useTranslation('ledger');
  const formatBalance = useBalanceFormat();
  const { openingBalance, closingBalance, lines } = ledger;
  const hasBalance = openingBalance !== null;
  const foreignColumns: IPrintColumn[] = ledger.account.tracksForeignCurrency
    ? [
        { label: t('ledger.column.currency'), type: 'whole' },
        { label: t('ledger.column.foreignAmount'), type: 'figure' },
        { label: t('ledger.column.rate'), type: 'figure' },
      ]
    : [];
  const columns: IPrintColumn[] = [
    { label: t('ledger.column.postingDate'), type: 'whole' },
    { label: t('ledger.column.entry'), type: 'short' },
    { label: t('ledger.column.description'), type: 'text' },
    { label: t('ledger.column.contraAccount'), type: 'text' },
    ...foreignColumns,
    { label: t('ledger.column.debit'), type: 'figure' },
    { label: t('ledger.column.credit'), type: 'figure' },
    ...(hasBalance ? [{ label: t('ledger.column.balance'), type: 'figure' } as const] : []),
  ];

  const toForeignCells = ({ foreign }: ILedgerLine): (string | null)[] =>
    foreign
      ? [
          foreign.currencyCode,
          formatForeignAmount(foreign.amount),
          foreign.exchangeRate && formatRate(foreign.exchangeRate),
        ]
      : ['', '', ''];
  const toRow = (line: ILedgerLine): IPrintRow => ({
    id: line.id,
    cells: [
      formatIsoAsVnDate(line.postingDate),
      getEntryText(line, t),
      getLineText(line, partnerCode, t),
      line.contraAccountText,
      ...(foreignColumns.length > 0 ? toForeignCells(line) : []),
      formatBookAmount(line.debit),
      formatBookAmount(line.credit),
      line.balance && formatBalance(line.balance),
    ],
  });
  /** A row that is no line: its label under "Diễn giải", then what the last columns hold. */
  const composeRow = (id: string, label: string, figures: (string | null)[]): IPrintRow => ({
    id,
    cells: ['', '', label, '', ...foreignColumns.map(() => ''), ...figures],
  });
  const composeBalanceRow = (id: string, label: string, balance: ISidedAmount | null) =>
    balance ? [composeRow(id, label, ['', '', formatBalance(balance)])] : [];

  return (
    <BookPrintTable
      columns={columns}
      rows={[
        ...composeBalanceRow('opening', getOpeningLabel(ledger, t), openingBalance),
        ...(lines.length > 0
          ? lines.map(toRow)
          : [composeRow('none', getNoLinesText(ledger, t), [])]),
        composeRow('total', t('ledger.totals'), [
          formatVnNumber(ledger.totalDebit, 0),
          formatVnNumber(ledger.totalCredit, 0),
        ]),
        ...composeBalanceRow('closing', getClosingLabel(ledger, t), closingBalance),
      ]}
    />
  );
};
