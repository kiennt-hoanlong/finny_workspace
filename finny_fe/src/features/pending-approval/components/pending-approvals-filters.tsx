import { useTranslation } from 'react-i18next';

import { Checkbox, cn, Field, FieldLabel, Select, SelectOption } from '@mindra-ui';

import { PENDING_APPROVAL_KINDS } from '../config';
import { usePendingApprovalParams } from '../search-params';
import styles from './pending-approval.module.css';

import type { IApprovalCompany, IPendingApprovalFilter } from '../types';

interface IPendingApprovalsFiltersProps {
  filter: IPendingApprovalFilter;
  /** The companies of the requests waiting. */
  companies: IApprovalCompany[];
}

/** "Loại", "Pháp nhân" and "Thiếu tệp" of Bảng 3.8, kept in the URL; a change goes back to page 1. */
export const PendingApprovalsFilters = ({ filter, companies }: IPendingApprovalsFiltersProps) => {
  const { t } = useTranslation('pendingApproval');
  const [, setParams] = usePendingApprovalParams();
  return (
    <div className={styles.toolbar}>
      <Field className={styles.filterField}>
        <FieldLabel htmlFor="approvals-kind">{t('filterKind')}</FieldLabel>
        <Select
          className={styles.filter}
          id="approvals-kind"
          value={filter.kind ?? ''}
          onChange={({ target }) => {
            const kind = PENDING_APPROVAL_KINDS.find((value) => value === target.value) ?? null;
            void setParams({ kind, page: null });
          }}
        >
          <SelectOption value="">{t('filterAll')}</SelectOption>
          {PENDING_APPROVAL_KINDS.map((kind) => (
            <SelectOption key={kind} value={kind}>
              {t(`kindName.${kind}`)}
            </SelectOption>
          ))}
        </Select>
      </Field>
      <Field className={styles.filterField}>
        <FieldLabel htmlFor="approvals-company">{t('filterCompany')}</FieldLabel>
        <Select
          className={styles.filter}
          id="approvals-company"
          value={filter.companyId ?? ''}
          onChange={({ target }) => {
            void setParams({ companyId: target.value || null, page: null });
          }}
        >
          <SelectOption value="">{t('filterAll')}</SelectOption>
          {companies.map(({ id, name }) => (
            <SelectOption key={id} value={id}>
              {name}
            </SelectOption>
          ))}
        </Select>
      </Field>
      <label className={cn(styles.checkboxFilter, 'mindra-text-sm-regular')}>
        <Checkbox
          checked={filter.isMissingFile}
          onChange={({ target }) => {
            void setParams({ missingFile: target.checked || null, page: null });
          }}
        />
        {t('missingFile')}
      </label>
    </div>
  );
};
