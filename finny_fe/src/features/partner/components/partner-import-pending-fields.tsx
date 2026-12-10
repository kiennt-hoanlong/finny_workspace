import { EPartnerImportColumn } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { cn } from '@mindra-ui';

import { getPartnerImportColumnLabelKey } from '../import-columns';
import styles from './partner-import-pending-fields.module.css';

import type { TPartnerImportCells } from '@finny/shared';

/** What design 4.6 (step 4) shows of a row: the data the suggestions were matched on. */
const FIELDS = [
  EPartnerImportColumn.Name,
  EPartnerImportColumn.TaxCode,
  EPartnerImportColumn.IdentityNo,
  EPartnerImportColumn.Address,
  EPartnerImportColumn.Phone,
  EPartnerImportColumn.BankAccountNo,
] as const;

/** The cells of a row waiting for a choice: one column on a phone, two on a tablet, three wider. */
export const PartnerImportPendingFields = ({ cells }: { cells: TPartnerImportCells }) => {
  const { t } = useTranslation('partner');

  return (
    <dl className={styles.fields}>
      {FIELDS.map((key) => {
        const value = cells[key]?.trim() ?? '';
        return (
          <div key={key} className={styles.field}>
            <dt className={cn(styles.label, 'mindra-text-xs-regular')}>
              {key === EPartnerImportColumn.Name
                ? t('import.pending.nameInFile')
                : t(getPartnerImportColumnLabelKey(key))}
            </dt>
            <dd className={cn(styles.value, 'mindra-text-sm-regular')}>
              {value || t('import.pending.noValue')}
            </dd>
          </div>
        );
      })}
    </dl>
  );
};
