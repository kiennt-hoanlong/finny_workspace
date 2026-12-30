import { EBooksVersion, ELedgerPartnerCode, ELedgerPartnerScope } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { BookPrintButton, BookPrintSheet } from '@/features/journal-book';
import { formatIsoAsVnDate } from '@mindra-ui';

import { LEDGER_FORM } from '../config';
import { useAccountLedgerPrint } from '../hooks';
import { toAccountLedgerExport } from '../search-params';
import { AccountLedgerPrintTable } from './account-ledger-print-table';

import type { IAccountLedgerPrint, ICodedRef } from '@finny/shared';
import type { TFunction } from 'i18next';

import type { TAccountLedgerKind } from '../ledger-trace';
import type { TPartnerCodeMode } from '../search-params';
import type { TAccountLedgerExportRequest, TAccountLedgerRequest } from '../types';

/** "Bộ lọc" in the head of the print: the version, then each filter that is on, by name. */
const getFilterText = (
  { filters }: IAccountLedgerPrint,
  { version, q, partnerScope, partnerCode }: TAccountLedgerExportRequest,
  t: TFunction<['ledger', 'journalBook']>,
): string => {
  const { partner, employee, department, project, expenseItem, fundSource } = filters;
  const say = (key: string, ref: ICodedRef | null): string | null =>
    ref && t(`print.filter.${key}`, { code: ref.code, name: ref.name });
  return [
    t(`journalBook:version.value.${version ?? EBooksVersion.Original}`),
    say('partner', partner),
    partner && partnerScope === ELedgerPartnerScope.OriginalOnly
      ? t('print.filter.originalCode')
      : null,
    say('employee', employee),
    say('department', department),
    say('project', project),
    say('expenseItem', expenseItem),
    say('cashSource', fundSource),
    q ? t('journalBook:print.journal.filter.search', { text: q }) : null,
    partnerCode === ELedgerPartnerCode.Posted ? t('print.filter.postedCode') : null,
  ]
    .filter(Boolean)
    .join(', ');
};

interface IAccountLedgerPrintButtonProps {
  kind: TAccountLedgerKind;
  /** The ledger on screen; `null` until there is one to ask for. */
  request: TAccountLedgerRequest | null;
  partnerCode: TPartnerCodeMode;
}

/**
 * "In" of "Sổ cái" and "Sổ chi tiết" (UC 4.7 bước 7; the button in Figma 3424:604195), for View of
 * FIN-13: the ledger under the filters on screen. No design draws the paper: it is that of "Sổ Nhật ký
 * chung" with the table of the screen, sideways for an account in a foreign currency.
 */
export const AccountLedgerPrintButton = ({
  kind,
  request,
  partnerCode,
}: IAccountLedgerPrintButtonProps) => {
  const { t } = useTranslation(['ledger', 'journalBook']);
  const { start, isPending, ready, finish } = useAccountLedgerPrint();
  const ledger = ready?.print.ledger;

  return (
    <>
      <BookPrintButton
        isDisabled={request === null}
        isPending={isPending}
        onPrint={() => request && start(toAccountLedgerExport(request, partnerCode))}
      />
      {ready && ledger ? (
        <BookPrintSheet
          head={ready.print}
          mark={t('journalBook:header.form', { code: LEDGER_FORM })}
          onDone={finish}
          orientation={ledger.account.tracksForeignCurrency ? 'landscape' : 'portrait'}
          notices={[
            ...(ledger.includesHiddenPay ? [t('journalBook:includesHiddenPay')] : []),
            ...(ready.print.hasOpenPeriod ? [t('journalBook:print.journal.openPeriod')] : []),
          ]}
          scope={t('journalBook:print.journal.scope', {
            from: formatIsoAsVnDate(ledger.range.from),
            to: formatIsoAsVnDate(ledger.range.to),
            filters: getFilterText(ready.print, ready.input, t),
          })}
          title={t(kind === 'sub' ? 'subLedger.accountTitle' : 'generalLedger.cardTitle', {
            code: ledger.account.code,
            name: ledger.account.name,
          })}
        >
          <AccountLedgerPrintTable
            ledger={ledger}
            partnerCode={
              ready.input.partnerCode === ELedgerPartnerCode.Posted ? 'posted' : 'current'
            }
          />
        </BookPrintSheet>
      ) : null}
    </>
  );
};
