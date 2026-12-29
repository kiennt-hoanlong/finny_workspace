import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { BooksVersionSelect } from '@/features/journal-book';
import { Field, FieldLabel } from '@mindra-ui';

import styles from './balances.module.css';

import type { EBooksVersion } from '@finny/shared';

interface IBooksVersionFieldProps {
  version: EBooksVersion;
  onVersionChange: (version: EBooksVersion) => void;
  className?: string;
}

/** "Version" in a filter row whose fields stand under their labels (UC 4.7 bước 14, UC 4.8 bước 1). */
export const BooksVersionField = ({
  version,
  onVersionChange,
  className,
}: IBooksVersionFieldProps) => {
  const { t } = useTranslation('journalBook');
  const id = useId();

  return (
    <Field className={className}>
      <FieldLabel htmlFor={id}>{t('version.label')}</FieldLabel>
      <BooksVersionSelect
        className={styles.fieldSelect}
        id={id}
        onVersionChange={onVersionChange}
        value={version}
      />
    </Field>
  );
};
