import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';

import { BookPageHeader, LedgerIncidentBanner } from '@/features/journal-book';
import { cn } from '@mindra-ui';

import { getBalanceTabPaths } from '../balance-trace';
import styles from './balances.module.css';

import type { EBooksVersion } from '@finny/shared';
import type { ReactNode } from 'react';

import type { IPeriodRange } from '../search-params';

interface IBalancesFrameProps {
  /** Said after the company under the title, where the design names the periods: "kỳ 01/2027". */
  scope?: string;
  /** The buttons of the title row. */
  actions?: ReactNode;
  /** The periods and the version on screen: the other tab opens on them too. */
  range: IPeriodRange | null;
  version: EBooksVersion;
  children: ReactNode;
}

const getTabClassName = ({ isActive }: { isActive: boolean }): string =>
  cn(styles.tab, isActive && styles.tabActive);

/**
 * What the two pages of "Số dư" share (Figma 736:337366, 745:26368): the header of the books, the
 * notice of an open incident (UC 4.8, 1b) and the two tabs. Each tab is a page of its own.
 */
export const BalancesFrame = ({
  scope,
  actions,
  range,
  version,
  children,
}: IBalancesFrameProps) => {
  const { t } = useTranslation('ledger');
  const tabPaths = getBalanceTabPaths(range, version);

  return (
    <div className={styles.screen}>
      <BookPageHeader
        actions={actions}
        scope={scope}
        section={t('balances.title')}
        title={t('balances.title')}
      />
      <LedgerIncidentBanner />
      <nav aria-label={t('balances.tabs')} className={styles.tabs}>
        <NavLink className={getTabClassName} to={tabPaths.trialBalance}>
          {t('trialBalance.title')}
        </NavLink>
        <NavLink className={getTabClassName} to={tabPaths.partyBalances}>
          {t('partyBalances.title')}
        </NavLink>
      </nav>
      {children}
    </div>
  );
};
