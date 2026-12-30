import { EReviewAccountStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useRoleNames } from '@/lib';
import { Checkbox, Select, SelectOption } from '@mindra-ui';

import { useAccessReviewFiltersQuery, useAccessReviewParams } from '../hooks';
import { accessReviewSearchParams } from '../search-params';
import { ReviewFiltersFailure, ReviewOptionFilter } from './access-review-filters';
import styles from './access-review.module.css';
import { ReviewSearchInput } from './review-search-input';

/** Value of the option that keeps everything: a select has no `null`. */
const ALL = '';

/**
 * Search and filters of "Rà soát quyền" (UC 4.12, step 2; Figma 736:300616). The companies and roles are
 * those the viewer may review. Every change goes back to page 1.
 */
export const AccessReviewToolbar = () => {
  const { t } = useTranslation('accessReview');
  const { nameOf } = useRoleNames();
  const [{ companyId, role, accountStatus, onlyAttention }, setParams] = useAccessReviewParams();
  const { data: filters } = useAccessReviewFiltersQuery();
  const allText = t('review.filter.all');

  return (
    <div className={styles.toolbar}>
      <ReviewSearchInput className={styles.reviewSearch} />
      <ReviewOptionFilter
        aria-label={t('review.filter.company')}
        className={styles.filter}
        composeText={(value) => t('review.filter.companyValue', { value })}
        offered={filters?.companies.map(({ id }) => id)}
        value={companyId ?? ALL}
        onChange={(event) => {
          void setParams({ companyId: event.target.value || null, page: null });
        }}
      >
        <SelectOption value={ALL}>
          {t('review.filter.companyValue', { value: allText })}
        </SelectOption>
        {filters?.companies.map(({ id, name }) => (
          <SelectOption key={id} value={id}>
            {t('review.filter.companyValue', { value: name })}
          </SelectOption>
        ))}
      </ReviewOptionFilter>
      <ReviewOptionFilter
        aria-label={t('review.filter.role')}
        className={styles.filter}
        composeText={(value) => t('review.filter.roleValue', { value })}
        offered={filters?.roles.map((option) => option.role)}
        value={role ?? ALL}
        onChange={(event) => {
          const next = accessReviewSearchParams.role.parse(event.target.value);
          void setParams({ role: next, page: null });
        }}
      >
        <SelectOption value={ALL}>{t('review.filter.roleValue', { value: allText })}</SelectOption>
        {filters?.roles.map((option) => (
          <SelectOption key={option.role} value={option.role}>
            {t('review.filter.roleValue', { value: nameOf(option.role, option.name) })}
          </SelectOption>
        ))}
      </ReviewOptionFilter>
      <Select
        aria-label={t('review.filter.accountStatus')}
        className={styles.filter}
        value={accountStatus ?? ALL}
        onChange={(event) => {
          const next = accessReviewSearchParams.accountStatus.parse(event.target.value);
          void setParams({ accountStatus: next, page: null });
        }}
      >
        <SelectOption value={ALL}>
          {t('review.filter.accountStatusValue', { value: allText })}
        </SelectOption>
        {Object.values(EReviewAccountStatus).map((value) => (
          <SelectOption key={value} value={value}>
            {t('review.filter.accountStatusValue', { value: t(`review.accountStatus.${value}`) })}
          </SelectOption>
        ))}
      </Select>
      <label className={styles.check}>
        <Checkbox
          checked={onlyAttention}
          onChange={(event) => {
            void setParams({ onlyAttention: event.target.checked || null, page: null });
          }}
        />
        <span className="mindra-text-sm-medium">{t('review.filter.onlyAttention')}</span>
      </label>
      <ReviewFiltersFailure />
    </div>
  );
};
