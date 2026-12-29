import { useTranslation } from 'react-i18next';

import { ReadFailure } from '@/features/approval';
import { cn, Field, FieldLabel } from '@mindra-ui';

import { composeCashFlowText } from '../sample-entry-view';
import { useCashFlowTargets } from '../use-sample-entry-cash-flow';
import { useSampleEntryErrorText } from '../use-sample-entry-error-text';
import styles from './sample-entry.module.css';

import type { ICashFlowTarget, ISampleEntry } from '@finny/shared';

import type { TSampleEntryForm } from '../use-sample-entry-form';

/** The lines of B03 an entry goes to, each on its own line (issue #71). */
export const SampleEntryCashFlowTargets = ({ targets }: { targets: ICashFlowTarget[] }) => {
  const { t } = useTranslation('sampleEntry');
  return (
    <ul className={styles.targets}>
      {targets.map((target) => {
        const text = composeCashFlowText(t, target);
        return <li key={text}>{text}</li>;
      })}
    </ul>
  );
};

interface ISampleEntryCashFlowFieldProps {
  form: TSampleEntryForm;
  /** `null` on "Thêm nghiệp vụ mẫu". */
  entry: ISampleEntry | null;
}

/**
 * Bảng 4.11a dòng 7, read only: the backend works it out from the lines as they are typed. An entry
 * without a cash line has no such field; a reading that failed says so.
 */
export const SampleEntryCashFlowField = ({ form, entry }: ISampleEntryCashFlowFieldProps) => {
  const { t } = useTranslation('sampleEntry');
  const errorText = useSampleEntryErrorText();
  const { targets, error, retry } = useCashFlowTargets(form, entry);

  if (targets.length === 0 && !error) return null;
  return (
    <Field data-invalid={error !== null}>
      <FieldLabel htmlFor="sample-entry-cash-flow">{t('field.cashFlowTargets')}</FieldLabel>
      <output
        className={cn(styles.targetsBox, 'mindra-text-sm-regular')}
        id="sample-entry-cash-flow"
      >
        {targets.map((target) => composeCashFlowText(t, target)).join('\n')}
      </output>
      {error ? <ReadFailure describeError={errorText} error={error} onRetry={retry} /> : null}
    </Field>
  );
};
