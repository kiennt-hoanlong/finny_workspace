import { EFiscalYearFileKind, TAX_NOTICE_NO_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Field, FieldLabel, LimitedInput } from '@mindra-ui';

import { composeFiscalYearFileUrl } from '../config';
import { FiscalYearDateField } from './fiscal-year-date-field';
import { FiscalYearFileField } from './fiscal-year-file-field';
import { FiscalYearReplacedFiles } from './fiscal-year-replaced-files';
import styles from './fiscal-year.module.css';

import type { IFiscalYearDetail } from '@finny/shared';

import type { TFiscalYearFormFile } from '../schemas';
import type { IFiscalYearFieldsProps } from './fiscal-year-period-fields';

/** A file downloads only while it is the one the saved year holds. */
const getDownloadUrl = (
  savedYear: IFiscalYearDetail | undefined,
  kind: EFiscalYearFileKind,
  value: TFiscalYearFormFile | null,
): string | null => {
  if (!savedYear) return null;
  const saved = kind === EFiscalYearFileKind.TaxNotice ? savedYear.taxNoticeFile : savedYear.fsFile;
  if (saved?.id === undefined || value?.id !== saved.id) return null;
  return composeFiscalYearFileUrl(savedYear.id, kind);
};

/**
 * Rows 7 to 10 and 12 of Bảng 4.3: the notice of the tax office with its copy, and the issue date
 * of the annual statements with the statements filed right under it (issue #9).
 */
export const FiscalYearNoticeFields = ({
  form,
  handlers,
  rules,
  errorOf,
  savedYear,
  lostFile,
}: IFiscalYearFieldsProps & {
  savedYear: IFiscalYearDetail | undefined;
  /** The file whose upload got no answer: one of the two. */
  lostFile: File | null;
}) => {
  const { t } = useTranslation('fiscalYear');
  const [taxNoticeDate, taxNoticeFile, fsIssuedOn, fsFile] = form.watch([
    'taxNoticeDate',
    'taxNoticeFile',
    'fsIssuedOn',
    'fsFile',
  ]);
  // The statements are attached with an issue date; neither changes while a change waits (3c).
  const isPending = rules.isStatementsChangePending;
  const isFsFileReadOnly = isPending || fsIssuedOn === null;
  const fsFileHint = isFsFileReadOnly ? null : t('hint.file');

  return (
    <>
      <Field>
        <FieldLabel htmlFor="fiscal-year-tax-notice-no">{t('field.taxNoticeNo')}</FieldLabel>
        <LimitedInput
          autoComplete="off"
          cutNote={t('error.taxNoticeNoCut')}
          id="fiscal-year-tax-notice-no"
          maxLength={TAX_NOTICE_NO_MAX_LENGTH}
          {...form.register('taxNoticeNo')}
        />
      </Field>
      <FiscalYearDateField
        errorText={errorOf('taxNoticeDate')}
        id="fiscal-year-tax-notice-date"
        label={t('field.taxNoticeDate')}
        onChange={(value) => handlers.set('taxNoticeDate', value)}
        value={taxNoticeDate}
      />
      <FiscalYearFileField
        downloadUrl={getDownloadUrl(savedYear, EFiscalYearFileKind.TaxNotice, taxNoticeFile)}
        errorText={errorOf('taxNoticeFile')}
        hint={t('hint.file')}
        id="fiscal-year-tax-notice-file"
        isReadOnly={false}
        label={t('field.taxNoticeFile')}
        lostFile={lostFile}
        onChange={(file) => handlers.changeFile('taxNoticeFile', file)}
        value={taxNoticeFile}
      />
      <FiscalYearDateField
        errorText={errorOf('fsIssuedOn')}
        id="fiscal-year-fs-issued-on"
        isReadOnly={isPending}
        label={t('field.fsIssuedOn')}
        onBlur={handlers.dropStatementsIfNoDate}
        onChange={(value) => handlers.set('fsIssuedOn', value)}
        placeholder={t('hint.fsIssuedOn')}
        value={fsIssuedOn}
      />
      <FiscalYearFileField
        className={styles.secondColumn}
        downloadUrl={getDownloadUrl(savedYear, EFiscalYearFileKind.Statements, fsFile)}
        errorText={errorOf('fsFile')}
        hint={fsFileHint}
        id="fiscal-year-fs-file"
        isReadOnly={isFsFileReadOnly}
        label={t('field.fsFile')}
        lostFile={lostFile}
        onChange={(file) => handlers.changeFile('fsFile', file)}
        value={fsFile}
      />
      {savedYear && savedYear.replacedFsFiles.length > 0 ? (
        <FiscalYearReplacedFiles className={styles.secondColumn} year={savedYear} />
      ) : null}
    </>
  );
};
