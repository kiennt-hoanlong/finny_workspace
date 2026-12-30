import { ELedgerPartyKind } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { subLedgerPath, TRACE_STATE } from '@/features/journal';
import { formatBookAmount } from '@/features/journal-book';
import {
  DataGrid,
  GridBody,
  GridCell,
  GridFoot,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import { BALANCE_COLUMNS, getTraceDays } from '../balance-trace';
import { getPartyRowKey, getPartyText } from '../party-texts';
import styles from './balances.module.css';
import { FigureCell } from './figure-cell';

import type { EBooksVersion, IPartyBalanceRow, IPartyBalances } from '@finny/shared';

import type { ISubLedgerPathQuery } from '@/features/journal';

import type { TBalanceColumn } from '../balance-trace';

/** Whose sub-ledger the row opens; `null` for a row of nobody, or of employees not named. */
const getPartyFilter = ({
  party,
}: IPartyBalanceRow): Pick<ISubLedgerPathQuery, 'partner' | 'employee'> | null => {
  if (!party) return null;
  return party.kind === ELedgerPartyKind.Partner ? { partner: party.id } : { employee: party.id };
};

interface IPartyCellProps {
  row: IPartyBalanceRow;
  /** The sub-ledger of the party over the periods of the table; `null` when there is none. */
  to: string | null;
}

/** Who the row is of, by name when it has one to show. */
const PartyCell = ({ row, to }: IPartyCellProps) => {
  const { t } = useTranslation('ledger');
  const text = getPartyText(row, t);
  if (!row.party || row.payrollMasked) return <GridCell>{text}</GridCell>;
  return (
    <GridCell className={styles.wrap}>
      {to === null ? (
        text
      ) : (
        <Link className={styles.rowLink} state={TRACE_STATE} to={to}>
          {text}
        </Link>
      )}
    </GridCell>
  );
};

/** The header row, which the card also draws over an empty table (Figma 745:26615). */
export const PartyBalancesHead = () => {
  const { t } = useTranslation('ledger');
  return (
    <GridHead>
      <GridRow>
        <GridHeaderCell className={styles.partyColumn}>{t('column.party')}</GridHeaderCell>
        {BALANCE_COLUMNS.map((column) => (
          <GridHeaderCell key={column} type="number">
            {t(`column.${column}`)}
          </GridHeaderCell>
        ))}
      </GridRow>
    </GridHead>
  );
};

interface IPartyBalancesTableProps {
  balances: IPartyBalances;
  /** The version of the books on screen, which every link leads on in (UC 4.8 bước 1). */
  version: EBooksVersion;
}

/**
 * "Số dư theo đối tượng" of one account (UC 4.8 bước 5; Figma 745:26368): a row for each partner
 * or employee, six figures a row, and the server's "Tổng cộng". A figure of a party, and its name,
 * open the sub-ledger of the account for that party (UC 4.9 bước 2).
 */
export const PartyBalancesTable = ({ balances, version }: IPartyBalancesTableProps) => {
  const { t } = useTranslation('ledger');
  const { account, range } = balances;

  const getLedgerPath = (row: IPartyBalanceRow, column?: TBalanceColumn): string | null => {
    const party = getPartyFilter(row);
    const days = column ? getTraceDays(range, column) : range;
    if (party === null || days === null) return null;
    return subLedgerPath({ account: account.id, ...party, from: days.from, to: days.to, version });
  };

  return (
    <DataGrid className={styles.table}>
      <PartyBalancesHead />
      <GridBody>
        {balances.rows.map((row) => (
          <GridRow key={getPartyRowKey(row)}>
            <PartyCell row={row} to={getLedgerPath(row)} />
            {BALANCE_COLUMNS.map((column) => (
              <FigureCell key={column} amount={row[column]} to={getLedgerPath(row, column)} />
            ))}
          </GridRow>
        ))}
      </GridBody>
      <GridFoot>
        <GridRow>
          <GridCell>{t('total')}</GridCell>
          {BALANCE_COLUMNS.map((column) => (
            <GridCell key={column} type="total">
              {formatBookAmount(balances.total[column])}
            </GridCell>
          ))}
        </GridRow>
      </GridFoot>
    </DataGrid>
  );
};
