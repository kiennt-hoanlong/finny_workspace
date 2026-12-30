import { EApiErrorCode, LEDGER_LINES_MAX } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { formatMonth } from '@/features/journal';
import { BookEmptyState, formatDayRange } from '@/features/journal-book';
import { hasErrorCode } from '@/lib';
import { Card, cn, formatVnNumber } from '@mindra-ui';

import { AccountLedgerTable } from './account-ledger-table';
import balanceStyles from './balances.module.css';
import { LedgerFailure } from './ledger-failure';
import { LedgerNotFound } from './ledger-not-found';

import type { IAccountLedger } from '@finny/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import type { TFunction } from 'i18next';

import type { ILedgerTraceContext } from '../ledger-trace';
import type { TPartnerCodeMode } from '../search-params';
import type { ILedgerScreenSlots } from './ledger-failure';
import type { TLedgerAskedFor } from './ledger-not-found';

/** "Sổ cái tài khoản 331 · Phải trả cho người bán", "Sổ chi tiết 331 · DT00150",
 * "Sổ chi tiết 1121 · VCB-HL" (design 4.9). */
const getLedgerTitle = (
  { account, party, fundSource }: IAccountLedger,
  isSub: boolean,
  t: TFunction<'ledger'>,
): string => {
  const narrowedTo = [party, fundSource].flatMap((ref) => (ref ? [ref.code] : [])).join(' · ');
  if (isSub && narrowedTo) {
    return t('subLedger.cardTitle', { account: account.code, party: narrowedTo });
  }
  return t(isSub ? 'subLedger.accountTitle' : 'generalLedger.cardTitle', {
    code: account.code,
    name: account.name,
  });
};

/**
 * The days of the ledger, then where its balances come from (design 4.9-02, 4.9-03, 4.9-06). "Theo
 * mã gốc" has no design: its balances are those of its own lines (UC 4.7, 4d), which the note says.
 * Nor has a ledger without balances (4a), whose note says so. With the hidden pay of every employee
 * in it, the balances are not those of the person it is narrowed to.
 */
const getLedgerNote = (
  { range, party, openingBalance, includesHiddenPay }: IAccountLedger,
  isByOriginalCode: boolean,
  t: TFunction<'ledger'>,
): string => {
  const days = formatDayRange(range.from, range.to);
  if (!openingBalance) return t('ledger.note.movementsOnly', { days });
  if (party && isByOriginalCode) return t('ledger.note.originalCode', { days });
  if (range.isFirstPeriod) return t('ledger.note.firstPeriod', { days });
  if (party && !includesHiddenPay) return t('ledger.note.byParty', { days });
  if (range.startsPeriod && range.endsPeriod) {
    return t('ledger.note.periods', {
      days,
      from: formatMonth(range.from),
      to: formatMonth(range.to),
    });
  }
  return days;
};

/** The one filter the address may name wrongly besides the account, when there is only one. */
const getAskedFor = ({ filters }: ILedgerTraceContext): TLedgerAskedFor => {
  const [first, ...others] = Object.entries(filters).flatMap(([name, value]) =>
    value === null ? [] : [name],
  );
  if (first === undefined) return 'account';
  if (others.length === 0 && first === 'partner') return 'party';
  if (others.length === 0 && (first === 'employee' || first === 'cashSource')) return first;
  return 'filter';
};

interface IAccountLedgerCardProps extends ILedgerScreenSlots {
  ledger: UseQueryResult<IAccountLedger>;
  context: ILedgerTraceContext;
  partnerCode: TPartnerCodeMode;
  highlightedLineId: string | null;
}

/**
 * The card of a ledger: its title and days over the table. A range of more lines than the server
 * answers asks for fewer days instead (UC 4.7, A2); an account the company does not have is said so.
 */
export const AccountLedgerCard = ({
  ledger,
  context,
  partnerCode,
  highlightedLineId,
  loading,
  renderError,
}: IAccountLedgerCardProps) => {
  const { t } = useTranslation(['ledger', 'journalBook']);

  if (ledger.isPending) return loading;
  if (ledger.isError) {
    const { error } = ledger;
    if (hasErrorCode(error, EApiErrorCode.LedgerRangeTooWide)) {
      return (
        <Card className={balanceStyles.card}>
          <BookEmptyState
            description={t('ledger.tooWideHint', { max: formatVnNumber(LEDGER_LINES_MAX, 0) })}
            icon="search"
            title={t('ledger.tooWideTitle')}
          />
        </Card>
      );
    }
    // BAD_REQUEST: the id in the address cannot name an account at all.
    if (hasErrorCode(error, EApiErrorCode.NotFound, EApiErrorCode.BadRequest)) {
      return <LedgerNotFound askedFor={getAskedFor(context)} />;
    }
    const handleRetry = (): void => {
      void ledger.refetch();
    };
    return <LedgerFailure error={error} onRetry={handleRetry} renderError={renderError} />;
  }

  return (
    <Card aria-busy={ledger.isPlaceholderData} className={balanceStyles.card}>
      <div className={balanceStyles.cardHeader}>
        <h2 className={cn(balanceStyles.cardTitle, 'mindra-text-sm-semibold')}>
          {getLedgerTitle(ledger.data, context.kind === 'sub', t)}
        </h2>
        <p className={cn(balanceStyles.cardNote, 'mindra-text-xs-regular')}>
          {getLedgerNote(ledger.data, context.partnerScope === 'original', t)}
        </p>
      </div>
      {ledger.data.includesHiddenPay ? (
        <p className={cn(balanceStyles.cardNotice, 'mindra-text-xs-semibold')}>
          {t('journalBook:includesHiddenPay')}
        </p>
      ) : null}
      <div
        className={cn(balanceStyles.tableScroll, ledger.isPlaceholderData && balanceStyles.stale)}
      >
        <AccountLedgerTable
          context={context}
          highlightedLineId={highlightedLineId}
          ledger={ledger.data}
          partnerCode={partnerCode}
        />
      </div>
    </Card>
  );
};
