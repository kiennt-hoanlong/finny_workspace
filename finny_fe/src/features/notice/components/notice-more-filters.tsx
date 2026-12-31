import { ENoticeReason } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { DATE_INVALID_KEY } from '@/lib';
import { cn, DayFilterField } from '@mindra-ui';

import { useNoticeListParams } from '../hooks';
import { isRangeInverted, noticeListSearchParams } from '../search-params';
import { NoticeFilterSelect } from './notice-filter-select';
import styles from './notice.module.css';

/**
 * The filters behind "Bộ lọc khác": the failure reason and the days the notices were written. A
 * range whose first day is after its last filters nothing and says so (UC-02, "Khoảng ngày").
 */
export const NoticeMoreFilters = () => {
  const { t } = useTranslation(['notice', 'common']);
  const [params, setParams] = useNoticeListParams();
  const isInverted = isRangeInverted(params);
  const invalidText = (field: string): string => t(DATE_INVALID_KEY, { field });

  return (
    <div className={styles.moreFilters}>
      <NoticeFilterSelect
        className={styles.filter}
        label={t('filter.reason')}
        value={params.reason}
        onValueChange={(value) => {
          const reason = noticeListSearchParams.reason.parse(value ?? '');
          void setParams({ reason, page: null });
        }}
        options={Object.values(ENoticeReason).map((value) => ({
          value,
          text: t(`reason.${value}`),
        }))}
      />
      <DayFilterField
        isLabelHidden
        className={cn(styles.dateFilter, isInverted && styles.invalid)}
        invalidText={invalidText}
        label={t('filter.from')}
        pickerLabel={t('filter.pickDate')}
        value={params.from}
        onValueChange={(from) => {
          void setParams({ from, page: null });
        }}
      />
      <DayFilterField
        isLabelHidden
        className={cn(styles.dateFilter, isInverted && styles.invalid)}
        invalidText={invalidText}
        label={t('filter.to')}
        pickerLabel={t('filter.pickDate')}
        value={params.to}
        onValueChange={(to) => {
          void setParams({ to, page: null });
        }}
      />
      {isInverted ? (
        <p className={cn(styles.rangeError, 'mindra-text-xs-regular')} role="alert">
          {t('filter.rangeInverted')}
        </p>
      ) : null}
    </div>
  );
};
