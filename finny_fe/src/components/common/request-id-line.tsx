import { useTranslation } from 'react-i18next';

import styles from './state.module.css';

/** The id a failed request was logged under, for the user to quote in a report. */
export const RequestIdLine = ({ id }: { id: string | undefined }) => {
  const { t } = useTranslation('common');
  return id ? <p className={styles.detail}>{t('error.requestId', { id })}</p> : null;
};
