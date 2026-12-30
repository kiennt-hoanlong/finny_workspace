import { ERecordFileCategory, RECORD_FILE_NOTE_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Field, FieldLabel, Select, SelectOption } from '@mindra-ui';

import styles from './partner-file-description-fields.module.css';
import { PartnerTextField } from './partner-text-field';

import type { UseFormRegisterReturn } from 'react-hook-form';

import type { TPartnerFileDescriptionFormValues } from '../schemas';

interface IPartnerFileDescriptionFieldsProps {
  id: string;
  category: UseFormRegisterReturn;
  /** The one chosen now: a payroll summary has a warning in the box of its note. */
  chosenCategory: TPartnerFileDescriptionFormValues['category'];
  note: UseFormRegisterReturn;
  isDisabled?: boolean;
}

/**
 * "Loại hồ sơ" and "Ghi chú" of a file, neither required (FIN-21 UC-05, "Thông tin lưu" rows 2 and
 * 3): side by side, in "Thêm tệp" and in a row being edited.
 */
export const PartnerFileDescriptionFields = ({
  id,
  category,
  chosenCategory,
  note,
  isDisabled = false,
}: IPartnerFileDescriptionFieldsProps) => {
  const { t } = useTranslation('partner');
  const isPayroll = chosenCategory === ERecordFileCategory.PayrollSummary;

  return (
    <div className={styles.fields}>
      <Field>
        <FieldLabel htmlFor={`${id}-category`}>{t('attachment.column.category')}</FieldLabel>
        <Select className={styles.select} id={`${id}-category`} {...category} disabled={isDisabled}>
          <SelectOption value="">{t('attachment.noCategory')}</SelectOption>
          {Object.values(ERecordFileCategory).map((each) => (
            <SelectOption key={each} value={each}>
              {t(`attachment.category.${each}`)}
            </SelectOption>
          ))}
        </Select>
      </Field>
      <PartnerTextField
        autoComplete="off"
        id={`${id}-note`}
        label={t('attachment.column.note')}
        maxLength={RECORD_FILE_NOTE_MAX_LENGTH}
        placeholder={t(isPayroll ? 'attachment.payrollNote' : 'attachment.notePlaceholder')}
        {...note}
        disabled={isDisabled}
      />
    </div>
  );
};
