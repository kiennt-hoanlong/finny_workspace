import { useTranslation } from 'react-i18next';

import { Button, Callout, formatIsoAsVnDate } from '@mindra-ui';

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
  const { t } = useTranslation(['numberingRule', 'common']);
  const errorText = useNumberingErrorText();
  const { draft, isChange, sampleNumber: sample, yearsError } = ruleForm;
  const date = draft.effectiveFrom === '' ? '' : formatIsoAsVnDate(draft.effectiveFrom);
  const who = typeName === null ? 'journal' : 'type';
  const description = isChange
    ? t(`sample.change.${who}`, { name: typeName, date })
    : t(`sample.setup.${who}`, { name: typeName, company: companyName });

  if (yearsError) {
    return (
      <Callout title={errorText(yearsError).text} tone="destructive">
        <Button onClick={ruleForm.reloadYears} type="button" variant="outline">
          {t('common:error.reload')}
        </Button>
      </Callout>
    );
  }
  if (sample === null) return null;
  return (
    <Callout title={t('sample.title', { sample })} tone="success">
      {description}
    </Callout>
  );
};
