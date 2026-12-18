import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { Field, FieldLabel } from '@mindra-ui';

import { describeAssignment, describeCashLine } from '../line-summary';
import styles from './cash-flow.module.css';

import type { ICashFlowLineDetail } from '@finny/shared';

/**
 * "Dòng tiền" and "Chỉ tiêu đang gắn", read only (Figma 743:75439). An `<output>` rather than a
 * read-only input: the text wraps, so who changed the indicator, when and why is never cut off.
 */
export const LineSummaryFields = ({ detail }: { detail: ICashFlowLineDetail }) => {
  const { t } = useTranslation('cashFlow');
  const id = useId();

  return (
    <>
      <Field>
        <FieldLabel htmlFor={`${id}-line`}>{t('edit.line')}</FieldLabel>
        <output className={styles.readOnlyText} id={`${id}-line`}>
          {describeCashLine(detail, t)}
        </output>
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
