import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { showOnScreen } from '@/features/journal';
import { formatVnd } from '@/lib';
import {
  Button,
  cn,
  DataGrid,
  formatVnNumber,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import { isWrongAmount } from '../edit-values';
import { sumParts } from '../format';
import { readSplitMismatch } from '../issues';
import styles from './cash-flow.module.css';
import { SplitPartRow } from './split-part-row';

import type { ICashFlowSplitMismatch } from '../types';
import type { TEditIndicatorForm } from '../use-edit-indicator';
import type { TIndicatorChoices } from '../use-indicator-choices';

interface ISplitPartsFieldsProps {
  edit: TEditIndicatorForm;
  indicators: TIndicatorChoices;
}

/**
 * What is wrong with the amounts once "Lưu" was refused, by the amounts as they are now: both 4a
 * and 4d may hold at once, and each goes as soon as it is put right. Parts the server added up to
 * something else are told with its figures.
 */
const useAmountProblems = ({ form, lineAmount, error }: TEditIndicatorForm) => {
  const values = useWatch({ control: form.control, name: 'parts' });
  const total = sumParts(values);
  const partsError = form.formState.errors.parts;
  const isRefused = Boolean(partsError?.root?.message) || Boolean(partsError?.message);
  const ownMismatch: ICashFlowSplitMismatch | null =
    isRefused && total !== lineAmount ? { partsTotal: total, lineAmount } : null;
  return {
    total,
    mismatch: ownMismatch ?? readSplitMismatch(error),
    /** The boxes to turn red, by the number of the part. */
    wrongAmounts: values.map((part) => isRefused && isWrongAmount(part)),
  };
};

/**
 * "Chia thành nhiều chỉ tiêu" (Figma 1665:234397): the parts, their total, a part more, and under
 * it what is wrong with the amounts (4a, 4d).
 */
export const SplitPartsFields = ({ edit, indicators }: ISplitPartsFieldsProps) => {
  const { t } = useTranslation(['cashFlow', 'common']);
  const { total, mismatch, wrongAmounts } = useAmountProblems(edit);
  const problems = [
    ...(wrongAmounts.includes(true) ? [t('split.notPositive')] : []),
    ...(mismatch
      ? [
          t('split.mismatch', {
            total: formatVnd(mismatch.partsTotal, t),
            amount: formatVnd(mismatch.lineAmount, t),
          }),
        ]
      : []),
  ];
  const totalClass = cn(styles.total, mismatch && styles.mismatch);

  return (
    <>
      <div className={styles.parts}>
        <DataGrid aria-label={t('split.label')}>
          <GridHead>
            <GridRow>
              <GridHeaderCell>{t('split.part')}</GridHeaderCell>
              <GridHeaderCell>{t('split.indicator')}</GridHeaderCell>
              <GridHeaderCell type="number">{t('split.amount')}</GridHeaderCell>
              <GridHeaderCell>
                <span className={styles.srOnly}>{t('table.actions')}</span>
              </GridHeaderCell>
            </GridRow>
          </GridHead>
          <GridBody>
            {edit.parts.map((field, index) => (
              <SplitPartRow
                key={field.id}
                edit={edit}
                index={index}
                indicators={indicators}
                isAmountWrong={wrongAmounts[index] === true}
              />
            ))}
            <GridRow>
              <GridCell />
              <GridCell className={totalClass}>{t('split.total')}</GridCell>
              <GridCell className={totalClass} type="number">
                {formatVnNumber(total, 0)}
              </GridCell>
              <GridCell />
            </GridRow>
          </GridBody>
        </DataGrid>
      </div>
      <Button className={styles.startButton} onClick={edit.addPart} type="button" variant="outline">
        {t('split.add')}
      </Button>
      {problems.map((problem) => (
        <p
          key={problem}
          ref={showOnScreen}
          className={cn(styles.message, styles.mismatch, 'mindra-text-sm-regular')}
          role="alert"
        >
          {problem}
        </p>
      ))}
    </>
  );
};
