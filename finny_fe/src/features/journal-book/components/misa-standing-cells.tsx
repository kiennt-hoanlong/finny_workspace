import { useTranslation } from 'react-i18next';

import { GridCell, GridHeaderCell } from '@mindra-ui';

import { MisaLabelBadges, MisaStateBadge } from './misa-standing-badges';
import styles from './misa-standing-cells.module.css';

import type { IMisaEntryStanding } from '@finny/shared';

/** The headers of the two columns every book has more in the MISA version (UC 4.7 bước 14). */
export const MisaStandingHeaderCells = () => {
  const { t } = useTranslation('journalBook');

  return (
    <>
      <GridHeaderCell className={styles.state}>{t('standing.state')}</GridHeaderCell>
      <GridHeaderCell className={styles.label}>{t('standing.label')}</GridHeaderCell>
    </>
  );
};

/** "Trạng thái" and "Nhãn" of the entry a row is of; `null` on a row that is of none. */
export const MisaStandingCells = ({ standing }: { standing: IMisaEntryStanding | null }) => {
  const { t } = useTranslation('journalBook');
  if (!standing) {
    return (
      <>
        <GridCell />
        <GridCell />
      </>
    );
  }
  const { state, labels } = standing;

  return (
    <>
      <GridCell>
        <MisaStateBadge state={state} />
      </GridCell>
      <GridCell>
        {labels.length > 0 ? (
          <div className={styles.labels}>
            <MisaLabelBadges labels={labels} />
          </div>
        ) : (
          t('standing.none')
        )}
      </GridCell>
    </>
  );
};
