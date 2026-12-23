import { useController } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Lookup } from '@mindra-ui';

import styles from './sample-entry.module.css';

import type { ISampleEntryRef } from '@finny/shared';

import type { TSampleEntryForm } from '../use-sample-entry-form';

interface ISampleEntryAccountCellProps {
  form: TSampleEntryForm;
  index: number;
  side: 'debitAccountId' | 'creditAccountId';
  /** The accessible name, such as "Tài khoản Nợ dòng 1". */
  label: string;
  accounts: ISampleEntryRef[];
  isInvalid: boolean;
}

/** "TK Nợ", "TK Có" of a line (Bảng 4.11b dòng 2, 3): shared accounts in use (QT-04). */
export const SampleEntryAccountCell = ({
  form,
  index,
  side,
  label,
  accounts,
  isInvalid,
}: ISampleEntryAccountCellProps) => {
  const { t } = useTranslation('sampleEntry');
  const {
    field: { ref, name, value, onChange, onBlur },
  } = useController({ control: form.control, name: `lines.${index}.${side}` });
  const isMissing = isInvalid && value === '';

  return (
    <Lookup
      ref={ref}
      aria-invalid={isMissing}
      aria-label={label}
      className={styles.account}
      codeLabel={t('line.accountCode')}
      emptyText={t('line.noAccount')}
      name={name}
      nameLabel={t('line.accountName')}
      onBlur={onBlur}
      onValueChange={(next) => onChange(next ?? '')}
      placeholder={t('line.account')}
      value={value === '' ? null : value}
      options={accounts.map((account) => ({
        value: account.id,
        code: account.code,
        name: account.name,
      }))}
    />
  );
};
