import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { useBalanceFormat } from '@/features/journal';
import { cn, GridCell, Tooltip } from '@mindra-ui';

import { TRACE_STATE } from '../balance-trace';
import { getLedgerOpeningPath } from '../ledger-trace';
import styles from './account-ledger.module.css';
import balanceStyles from './balances.module.css';

import type { IAccountLedger } from '@finny/shared';

import type { ILedgerTraceContext } from '../ledger-trace';

interface ILedgerOpeningCellProps {
  ledger: IAccountLedger;
  context: ILedgerTraceContext;
}

/**
 * The balance of the first row of a ledger. It opens the ledger of the days before, whose closing
 * balance it is (UC 4.9, 1b). In the first period nothing comes before: its 0 says why instead
 * (1a, design 4.9-06).
 */
export const LedgerOpeningCell = ({ ledger, context }: ILedgerOpeningCellProps) => {
  const { t } = useTranslation('ledger');
  const formatBalance = useBalanceFormat();
  const { openingBalance, range } = ledger;

  if (!openingBalance) return <GridCell type="number" />;
  const text = formatBalance(openingBalance);
  if (range.isFirstPeriod) {
    return (
      <GridCell className={cn(balanceStyles.figure, styles.hinted)} type="number">
        <Tooltip content={t('ledger.firstPeriod')}>
          <button className={styles.hint} type="button">
            {text}
          </button>
        </Tooltip>
      </GridCell>
    );
  }
  if (!range.previousRange) return <GridCell type="number">{text}</GridCell>;
  return (
    <GridCell className={balanceStyles.figure} type="number">
      <Link
        className={styles.openingLink}
        state={TRACE_STATE}
        to={getLedgerOpeningPath(context, range.previousRange)}
      >
        {text}
      </Link>
    </GridCell>
  );
};
