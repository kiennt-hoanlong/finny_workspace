import { useTranslation } from 'react-i18next';

import { Checkbox } from '@mindra-ui';

import { useEmployeeListParams } from '../hooks';
import { EMPLOYEE_FLAG_FILTERS } from '../search-params';
import styles from './employee.module.css';

/**
 * "Có ngày nghỉ việc", "Chưa nối tài khoản", "Thiếu số CCCD" (Bảng 3.8). Figma 739:101223 does not
 * draw them; they follow "Chỉ hiện dòng cần chú ý" of "Rà soát quyền". Each change goes back to
 * page 1.
 */
export const EmployeeFlagFilters = () => {
  const { t } = useTranslation('employee');
  const [params, setParams] = useEmployeeListParams();

  return (
    <div className={styles.flags}>
      {EMPLOYEE_FLAG_FILTERS.map((flag) => (
        <label key={flag} className={styles.check}>
          <Checkbox
            checked={params[flag]}
            onChange={(event) => {
              void setParams({ [flag]: event.target.checked || null, page: null });
            }}
          />
          <span className="mindra-text-sm-medium">{t(`filter.${flag}`)}</span>
        </label>
      ))}
    </div>
  );
};
