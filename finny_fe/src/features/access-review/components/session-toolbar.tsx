import { ESessionState } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Select, SelectOption } from '@mindra-ui';

import { SESSION_STATE_ALL } from '../config';
import { useSessionsParams } from '../hooks';
import { sessionsSearchParams } from '../search-params';
import { SessionUsersFailure } from './access-review-filters';
import styles from './access-review.module.css';
import { SessionUserFilter } from './session-user-filter';

/** Filters of the sessions tab (Bảng 3.8; Figma 736:309331): user, state (open by default). */
export const SessionToolbar = () => {
  const { t } = useTranslation('accessReview');
  const [{ state }, setParams] = useSessionsParams();

  return (
    <div className={styles.toolbar}>
      <SessionUserFilter />
      <Select
        aria-label={t('sessions.filter.state')}
        className={styles.filter}
        value={state}
        onChange={(event) => {
          const next = sessionsSearchParams.state.parse(event.target.value);
          void setParams({ state: next, page: null });
        }}
      >
        <SelectOption value={SESSION_STATE_ALL}>
          {t('sessions.filter.stateValue', { value: t('sessions.filter.all') })}
        </SelectOption>
        {Object.values(ESessionState).map((value) => (
          <SelectOption key={value} value={value}>
            {t('sessions.filter.stateValue', { value: t(`sessions.state.${value}`) })}
          </SelectOption>
        ))}
      </Select>
      <SessionUsersFailure />
    </div>
  );
};
