import { useTranslation } from 'react-i18next';

import { getErrorTextKey } from '@/lib';
import { Button, Callout } from '@mindra-ui';

import { useAccessReviewParams, usePrintAccessReviewMutation } from '../hooks';
import { toAccessReviewFilter } from '../search-params';
import styles from './access-review.module.css';

/**
 * "In" (UC 4.12, step 5): records the print with the filters in use, then opens the browser's
 * print. A print that could not be recorded says why and does not print.
 */
export const PrintAccessReviewButton = () => {
  const { t } = useTranslation(['accessReview', 'common']);
  const [params] = useAccessReviewParams();
  const { mutate, isPending, error } = usePrintAccessReviewMutation();

  return (
    <>
      <Button
        className={styles.print}
        disabled={isPending}
        onClick={() => mutate(toAccessReviewFilter(params))}
        variant="outline"
      >
        {t('review.print')}
      </Button>
      {error ? (
        <Callout
          className={styles.notice}
          title={t(`common:${getErrorTextKey(error)}`)}
          tone="destructive"
        />
      ) : null}
    </>
  );
};
