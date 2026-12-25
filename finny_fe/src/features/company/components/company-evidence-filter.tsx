import { useTranslation } from 'react-i18next';

import { Field, FieldLabel, Select, SelectOption } from '@mindra-ui';

import { useCompanyListParams } from '../hooks';
import styles from './company.module.css';

const ALL = '';
const MISSING = 'missing';

/** The filter "Thiếu tệp" of the company list (FIN-01 Bảng 3.8, QT-36c a). */
export const CompanyEvidenceFilter = () => {
  const { t } = useTranslation('company');
  const [{ evidenceMissing }, setParams] = useCompanyListParams();

  return (
    <Field className={styles.statusFilter}>
      <FieldLabel htmlFor="company-evidence-filter">{t('evidence.title')}</FieldLabel>
      <Select
        className={styles.select}
        id="company-evidence-filter"
        value={evidenceMissing ? MISSING : ALL}
        onChange={(event) => {
          void setParams({ evidenceMissing: event.target.value === MISSING });
        }}
      >
        <SelectOption value={ALL}>{t('list.allEvidence')}</SelectOption>
        <SelectOption value={MISSING}>{t('evidence.missing')}</SelectOption>
      </Select>
    </Field>
  );
};
