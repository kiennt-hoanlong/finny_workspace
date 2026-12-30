import { EBooksVersion } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { formatIsoAsVnDate, formatVnNumber } from '@mindra-ui';

import { JOURNAL_FORM } from '../config';
import { formatBookAmount } from '../format';
import { toGeneralJournalPrintInput } from '../search-params';
import { useGeneralJournalPrint } from '../use-book-prints';
import { useGeneralJournalParams } from '../use-general-journal-params';
import { BookPrintButton } from './book-print-button';
import { BookPrintSheet } from './book-print-sheet';
import { BookPrintTable } from './book-print-table';

import type {
  IGeneralJournalPrint,
  IGeneralJournalPrintFilters,
  TGeneralJournalPrintInput,
} from '@finny/shared';
import type { TFunction } from 'i18next';

import type { IPrintColumn } from './book-print-table';

/**
 * The words of "Bộ lọc" in the head of a print: the version and the account, then each filter that
 * is on, by the name the server has for it.
 */
const getFilterText = (
  t: TFunction<'journalBook'>,
  { version, q, missingAttachment, status, kind, misaState, misaLabel }: TGeneralJournalPrintInput,
  { account, documentType, partner, employee, createdBy }: IGeneralJournalPrintFilters,
): string => {
  const statusKey = version === EBooksVersion.Misa ? 'originalStatus' : 'status';
  const party = partner ?? employee;
  const state = misaState && t(`standing.stateValue.${misaState}`);
  const label = misaLabel && t(`standing.labelValue.${misaLabel}`);
  return [
    t(`version.value.${version ?? EBooksVersion.Original}`),
    account
      ? t('print.journal.filter.account', { code: account.code, name: account.name })
      : t('print.journal.filter.allAccounts'),
    party && t('print.journal.filter.party', { code: party.code, name: party.name }),
    q && t('print.journal.filter.search', { text: q }),
    missingAttachment && t('print.journal.filter.missingAttachment'),
    status && t(`print.journal.filter.${statusKey}`, { status: t(`status.${status}`) }),
    kind && t('print.journal.filter.kind', { kind: t(`entry.kind.${kind}`) }),
    documentType && t('print.journal.filter.documentType', { name: documentType.name }),
    createdBy && t('print.journal.filter.createdBy', { name: createdBy.name }),
    state && t('print.journal.filter.state', { state }),
    label && t('print.journal.filter.label', { label }),
  ]
    .filter(Boolean)
    .join(', ');
};

/** The seven columns of mẫu S03a-DN and "Tổng cộng", the lines in the order the server gave them. */
const JournalPrintTable = ({ print }: { print: IGeneralJournalPrint }) => {
  const { t } = useTranslation(['journalBook', 'journal']);
  const columns: IPrintColumn[] = [
    { label: t('print.journal.postingDate'), type: 'whole' },
    { label: t('journal.column.entryNumber'), type: 'whole' },
    { label: t('journal.column.documentNumber'), type: 'short' },
    { label: t('journal.column.description'), type: 'text' },
    { label: t('journal.column.account'), type: 'whole' },
    { label: t('journal:side.DEBIT'), type: 'figure' },
    { label: t('journal:side.CREDIT'), type: 'figure' },
  ];
  const total = [formatVnNumber(print.totalDebit, 0), formatVnNumber(print.totalCredit, 0)];

  return (
    <BookPrintTable
      columns={columns}
      rows={[
        ...print.lines.map((line) => ({
          id: `${line.entryId}-${line.lineNo}`,
          cells: [
            formatIsoAsVnDate(line.postingDate),
            line.entryNumber,
            line.documentNumber,
            line.description ?? t('journal.maskedDescription'),
            line.accountCode,
            formatBookAmount(line.debit),
            formatBookAmount(line.credit),
          ],
        })),
        { id: 'total', cells: ['', '', '', t('journal.total'), '', ...total] },
      ]}
    />
  );
};

/**
 * "In" of "Sổ Nhật ký chung" (UC 4.7 bước 7; Figma 1827:349092), for View of FIN-13: every line of
 * the version, the days and the filters on screen when it was pressed.
 */
export const GeneralJournalPrintButton = () => {
  const { t } = useTranslation('journalBook');
  const [params] = useGeneralJournalParams();
  const { start, isPending, ready, finish } = useGeneralJournalPrint();

  return (
    <>
      <BookPrintButton
        isPending={isPending}
        onPrint={() => start(toGeneralJournalPrintInput(params))}
      />
      {ready ? (
        <BookPrintSheet
          head={ready.print}
          mark={t('header.form', { code: JOURNAL_FORM })}
          onDone={finish}
          orientation="portrait"
          title={t('journal.title')}
          notices={[
            ...(ready.print.includesHiddenPay ? [t('includesHiddenPay')] : []),
            ...(ready.print.hasOpenPeriod ? [t('print.journal.openPeriod')] : []),
          ]}
          scope={t('print.journal.scope', {
            from: formatIsoAsVnDate(ready.print.range.from),
            to: formatIsoAsVnDate(ready.print.range.to),
            filters: getFilterText(t, ready.input, ready.print.filters),
          })}
        >
          <JournalPrintTable print={ready.print} />
        </BookPrintSheet>
      ) : null}
    </>
  );
};
