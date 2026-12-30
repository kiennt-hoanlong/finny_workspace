import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { Field, FieldLabel, Select, SelectOption } from '@mindra-ui';

import { describeAssignment, describeCashLine } from '../line-summary';
import styles from './cash-flow.module.css';

import type { ICashFlowLineDetail } from '@finny/shared';

import type { ICashLineOption } from '../entry-cash-lines';

/** The cash lines of an entry to pick from, when the box opens on an entry with several. */
export interface ICashLineChoice {
  options: readonly ICashLineOption[];
  /** The option shown: the line the box reads. */
  lineId: string;
  onChange: (lineId: string) => void;
}

interface ILineSummaryFieldsProps {
  detail: ICashFlowLineDetail;
  lineChoice?: ICashLineChoice;
  /** The box is being saved: the line stays. */
  isDisabled: boolean;
}

/**
 * "Dòng tiền" and "Chỉ tiêu đang gắn", read only (Figma 1665:234292). An `<output>` rather than a
 * read-only input: the text wraps, so who changed the indicator, when and why is never cut off.
 * Opened from an entry with several cash lines, "Dòng tiền" picks one of them (chốt 6b V3), while
 * the line of the box is still one of them.
 */
export const LineSummaryFields = ({ detail, lineChoice, isDisabled }: ILineSummaryFieldsProps) => {
  const { t } = useTranslation('cashFlow');
  const id = useId();
  const isChoosable = lineChoice?.options.some((option) => option.id === lineChoice.lineId);

  return (
    <>
      <Field>
        <FieldLabel htmlFor={`${id}-line`}>{t('edit.line')}</FieldLabel>
        {lineChoice && isChoosable ? (
          <Select
            className={styles.select}
            disabled={isDisabled}
            id={`${id}-line`}
            onChange={(event) => lineChoice.onChange(event.target.value)}
            value={lineChoice.lineId}
          >
            {lineChoice.options.map((option) => (
              <SelectOption key={option.id} value={option.id}>
                {option.label}
              </SelectOption>
            ))}
          </Select>
        ) : (
          <output className={styles.readOnlyText} id={`${id}-line`}>
            {describeCashLine(detail, t)}
          </output>
        )}
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-current`}>{t('edit.current')}</FieldLabel>
        <output className={styles.readOnlyText} id={`${id}-current`}>
          {describeAssignment(detail, t)}
        </output>
      </Field>
    </>
  );
};
