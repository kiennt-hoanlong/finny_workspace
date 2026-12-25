import { EReportLineMethod, EReportSign, isDualBalanceAccount } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Field, FieldLabel, Input } from '@mindra-ui';

import { composeLineText } from '../report-line-view';
import { useReportLineChoices } from '../use-report-line-form';
import { ReportLineAccountField, ReportLineSelectField } from './report-line-fields';
import styles from './report-line.module.css';

import type { IReportLine, IReportLineAccount } from '@finny/shared';

import type { TAccountRow } from '../report-line-view';
import type { TReportLineFieldErrors, TReportLineForm } from '../use-report-line-form';

interface IReportLineFormFieldsProps {
  form: TReportLineForm;
  line: IReportLine;
  row: IReportLineAccount | null;
  accounts: TAccountRow[];
  errors: TReportLineFieldErrors;
}

const isMethod = (value: string): value is EReportLineMethod =>
  Object.values(EReportLineMethod).some((method) => method === value);

/** Bảng 4.5 in the order of Figma 673:139320; the methods and terms follow the account. */
export const ReportLineFormFields = ({
  form,
  line,
  row,
  accounts,
  errors,
}: IReportLineFormFieldsProps) => {
  const { t } = useTranslation('reportLine');
  const choices = useReportLineChoices(form, line.template, accounts);
  const { account } = choices;
  const dualHint = account?.balanceBySubAccount ? 'field.dualHintBySubAccount' : 'field.dualHint';

  return (
    <div className={styles.formFields}>
      <Field className={styles.wide}>
        <FieldLabel htmlFor="report-line-line">{t('field.line')}</FieldLabel>
        <Input
          readOnly
          className={styles.readOnly}
          id="report-line-line"
          value={`${line.template} · ${composeLineText(line)}`}
        />
      </Field>
      <ReportLineAccountField
        errors={errors}
        form={form}
        keptId={row?.account?.id ?? null}
        name="accountId"
        onChoose={choices.setAccount}
      />
      <ReportLineSelectField
        className={styles.wide}
        errors={errors}
        form={form}
        name="method"
        onChoose={(value) => choices.setMethod(isMethod(value) ? value : '')}
        options={choices.methods.map((value) => ({ value, label: t(`method.${value}`) }))}
        hint={
          account && isDualBalanceAccount(account) ? t(dualHint, { account: account.code }) : null
        }
      />
      {choices.hasContraAccount ? (
        <ReportLineAccountField
          errors={errors}
          form={form}
          keptId={row?.contraAccount?.id ?? null}
          name="contraAccountId"
        />
      ) : null}
      <ReportLineSelectField
        errors={errors}
        form={form}
        name="sign"
        options={Object.values(EReportSign).map((value) => ({ value, label: t(`sign.${value}`) }))}
      />
      <ReportLineSelectField
        errors={errors}
        form={form}
        name="term"
        options={choices.terms.map((value) => ({ value, label: t(`term.${value}`) }))}
      />
    </div>
  );
};
