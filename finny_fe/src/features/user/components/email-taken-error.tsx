import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { FieldError } from '@mindra-ui';

import { getUserPath } from '../config';
import { useUserByEmailQuery } from '../hooks';
import styles from './user.module.css';

/**
 * FIN-01 UC 4.4, 3c: the email already has an account, with the way to it. The link shows once
 * the account is found in the list of the working company.
 */
export const EmailTakenError = ({ email }: { email: string }) => {
  const { t } = useTranslation('user');
  const { data: owner } = useUserByEmailQuery(email);

  return (
    <FieldError>
      {t('form.error.emailTaken')}
      {owner ? (
        <Link className={styles.takenLink} to={getUserPath(owner.id)}>
          {t('form.openTakenAccount')}
        </Link>
      ) : null}
    </FieldError>
  );
};
