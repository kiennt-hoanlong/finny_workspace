import { useTranslation } from 'react-i18next';

import { ReadFailure } from '@/features/approval';
import { Callout, formatIsoAsVnDate, readIsoDate } from '@mindra-ui';

import { useNumberingErrorText } from '../use-numbering-error-text';

import type { TNumberingRuleForm } from '../use-numbering-rule-form';

interface INumberingSampleCalloutProps {
  ruleForm: TNumberingRuleForm;
  companyName: string;
  /** The type in a sentence; `null` for the journal entry numbers. */
  typeName: string | null;
}

/**
 * "Số ví dụ" (Bảng 4.17a dòng 10), recomputed on every change (bước 4; Figma 681:60726). It needs
 * the fiscal years: nothing while they are read, the failure and "Tải lại" when they could not be.
 */
export const NumberingSampleCallout = ({
  ruleForm,
  companyName,
  typeName,
}: INumberingSampleCalloutProps) => {
  const { t } = useTranslation('numberingRule');
  const errorText = useNumberingErrorText();
  const { draft, isChange, sampleNumber: sample, yearsError } = ruleForm;
  const day = readIsoDate(draft.effectiveFrom);
  const who = typeName === null ? 'journal' : 'type';
  const describe = (): string | null => {
    if (!isChange) return t(`sample.setup.${who}`, { name: typeName, company: companyName });
    // The sentence is about the day: nothing to say while the box holds none.
    return day ? t(`sample.change.${who}`, { name: typeName, date: formatIsoAsVnDate(day) }) : null;
  };

  if (yearsError) {
    return (
      <ReadFailure
        describeError={(error) => errorText(error).text}
        error={yearsError}
        onRetry={ruleForm.reloadYears}
      />
    );
  }
  if (sample === null) return null;
  return (
    <Callout title={t('sample.title', { sample })} tone="success">
      {describe()}
    </Callout>
  );
};
