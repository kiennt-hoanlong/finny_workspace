import { useTranslation } from 'react-i18next';

import { Callout, formatIsoAsVnDate } from '@mindra-ui';

import type { TNumberingRuleForm } from '../use-numbering-rule-form';

interface INumberingSampleCalloutProps {
  ruleForm: TNumberingRuleForm;
  companyName: string;
  /** The type in a sentence; `null` for the journal entry numbers. */
  typeName: string | null;
}

/** "Số ví dụ" (Bảng 4.17a dòng 10), recomputed on every change (bước 4; Figma 681:60726). */
export const NumberingSampleCallout = ({
  ruleForm,
  companyName,
  typeName,
}: INumberingSampleCalloutProps) => {
  const { t } = useTranslation('numberingRule');
  const { draft, isChange, sampleNumber: sample } = ruleForm;
  const date = draft.effectiveFrom === '' ? '' : formatIsoAsVnDate(draft.effectiveFrom);
  const who = typeName === null ? 'journal' : 'type';
  const description = isChange
    ? t(`sample.change.${who}`, { name: typeName, date })
    : t(`sample.setup.${who}`, { name: typeName, company: companyName });

  return (
    <Callout title={t('sample.title', { sample })} tone="success">
      {description}
    </Callout>
  );
};
