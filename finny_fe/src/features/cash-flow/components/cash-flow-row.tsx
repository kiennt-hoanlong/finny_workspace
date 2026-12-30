import { ECashFlowClassification, ECashFlowDirection } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { journalEntryPath } from '@/features/journal';
import { formatBookAmount } from '@/features/journal-book';
import { Badge, formatIsoAsVnDate, GridCell, GridCheckboxCell, GridRow } from '@mindra-ui';

import { formatCashAccount, formatCodedName } from '../format';
import styles from './cash-flow.module.css';

import type { ICashFlowLineView } from '@finny/shared';

/** "Chưa phân loại" in amber, "Không tính" in grey (chốt 6b V2), else the indicator. */
const IndicatorLabel = ({ line }: { line: ICashFlowLineView }) => {
  const { t } = useTranslation('cashFlow');
  if (line.classification === ECashFlowClassification.Unclassified) {
    return <Badge variant="warning">{t('classification.UNCLASSIFIED')}</Badge>;
  }
  if (line.classification === ECashFlowClassification.Excluded || line.indicator === null) {
    return <Badge variant="secondary">{t('classification.EXCLUDED')}</Badge>;
  }
  const text = formatCodedName(line.indicator);
  return (
    <span className={styles.clip} title={text}>
      {text}
    </span>
  );
};

interface ICashFlowRowProps {
  line: ICashFlowLineView;
  /** Set for a user who may post: the tick of the row and "Sửa chỉ tiêu" (UC 4.14, 3b). */
  edit?: { isSelected: boolean; onToggle: () => void; onOpen: () => void };
}

/** One cash line (Figma 1709:199488); the entry number opens the entry. */
export const CashFlowRow = ({ line, edit }: ICashFlowRowProps) => {
  const { t } = useTranslation('cashFlow');
  const { entryNumber } = line.entry;
  const description = line.payrollMasked ? t('table.masked') : line.description;
  const isIn = line.direction === ECashFlowDirection.In;

  return (
    <GridRow isSelected={edit?.isSelected}>
      {edit ? (
        <GridCheckboxCell
          checked={edit.isSelected}
          label={t('table.select', { entry: entryNumber })}
          onChange={edit.onToggle}
        />
      ) : null}
      <GridCell className={styles.nowrap}>{formatIsoAsVnDate(line.postingDate)}</GridCell>
      <GridCell className={styles.nowrap} type="link">
        <Link to={journalEntryPath(line.entry.id)}>{entryNumber}</Link>
      </GridCell>
      <GridCell className={styles.description}>
        <span className={styles.clip} title={description ?? undefined}>
          {description}
        </span>
      </GridCell>
      <GridCell className={styles.nowrap}>{formatCashAccount(line)}</GridCell>
      <GridCell>
        <span className={styles.withBadge}>
          {line.contraAccountText}
          {line.isInternal ? <Badge variant="secondary">{t('table.internal')}</Badge> : null}
        </span>
      </GridCell>
      <GridCell type="number">{isIn ? formatBookAmount(line.amount) : ''}</GridCell>
      <GridCell type="number">{isIn ? '' : formatBookAmount(line.amount)}</GridCell>
      <GridCell className={styles.indicator}>
        <IndicatorLabel line={line} />
      </GridCell>
      <GridCell className={styles.nowrap}>{t(`source.${line.source}`)}</GridCell>
      {edit ? (
        <GridCell>
          {line.canEdit ? (
            <button
              aria-label={t('table.editFor', { entry: entryNumber })}
              className={styles.textButton}
              onClick={edit.onOpen}
              type="button"
            >
              {t('table.edit')}
            </button>
          ) : null}
        </GridCell>
      ) : null}
    </GridRow>
  );
};
