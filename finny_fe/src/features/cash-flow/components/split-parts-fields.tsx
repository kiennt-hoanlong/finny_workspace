import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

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

import { sumParts } from '../format';
import { readSplitMismatch } from '../issues';
import styles from './cash-flow.module.css';
import { SplitPartRow } from './split-part-row';

import type { UseFieldArrayReturn, UseFormReturn } from 'react-hook-form';

import type { TEditIndicatorFormValues } from '../form-schemas';
import type { TIndicatorChoices } from '../use-indicator-choices';

interface ISplitPartsFieldsProps {
  form: UseFormReturn<TEditIndicatorFormValues>;
  parts: UseFieldArrayReturn<TEditIndicatorFormValues, 'parts'>;
  indicators: TIndicatorChoices;
  /** What the parts must add up to: the whole group. */
  lineAmount: number;
  /** The last refusal of route 6.3: its figures when the parts did not add up. */
  error: Error | null;
}

/**
 * "Chia thành nhiều chỉ tiêu" (Figma 743:75811): the parts, their total, a part more, and the
 * sentence of 4a when they do not add up, checked before sending and told again by the server.
 */
export const SplitPartsFields = ({
  form,
  parts,
  indicators,
  lineAmount,
  error,
}: ISplitPartsFieldsProps) => {
  const { t } = useTranslation(['cashFlow', 'common']);
  const values = useWatch({ control: form.control, name: 'parts' });
  const total = sumParts(values);
  const partsError = form.formState.errors.parts;
  const isOff = Boolean(partsError?.root?.message) || Boolean(partsError?.message);
  const figures = isOff ? { partsTotal: total, lineAmount } : readSplitMismatch(error);
  const message = figures
    ? t('split.mismatch', {
        total: formatVnd(figures.partsTotal, t),
        amount: formatVnd(figures.lineAmount, t),
      })
    : null;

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
            {parts.fields.map((field, index) => (
              <SplitPartRow
                key={field.id}
                canRemove={parts.fields.length > 1}
                form={form}
                index={index}
                indicators={indicators}
                onRemove={() => parts.remove(index)}
              />
            ))}
            <GridRow>
              <GridCell />
              <GridCell className={cn(styles.total, message && styles.mismatch)}>
                {t('split.total')}
              </GridCell>
              <GridCell className={cn(styles.total, message && styles.mismatch)} type="number">
                {formatVnNumber(total, 0)}
              </GridCell>
              <GridCell />
            </GridRow>
          </GridBody>
        </DataGrid>
      </div>
      <Button
        className={styles.startButton}
        onClick={() => parts.append({ choice: '', amount: null })}
        type="button"
        variant="outline"
      >
        {t('split.add')}
      </Button>
      {message ? (
        <p className={cn(styles.message, styles.mismatch, 'mindra-text-sm-regular')} role="alert">
          {message}
        </p>
      ) : null}
    </>
  );
};
