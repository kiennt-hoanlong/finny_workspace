import { useEffect } from 'react';

import { useTranslation } from 'react-i18next';

import { getErrorTextKey } from '@/lib';
import { Button, Callout } from '@mindra-ui';

import { useAccessReviewParams, usePrintAccessReviewMutation } from '../hooks';
import { getEmptyReviewTextKey, toAccessReviewFilter } from '../search-params';
import { AccessReviewPrintout } from './access-review-printout';
import styles from './access-review.module.css';

/**
 * "In" (UC 4.12, step 5): reads every row the search and the filters keep, records the print, then
 * opens the browser's print, which saves a PDF as well. One that could not be read or recorded says
 * why and does not print.
 */
export const PrintAccessReviewButton = () => {
  const { t } = useTranslation(['accessReview', 'common']);
  const [params] = useAccessReviewParams();
  const { mutate, isPending, error, data, variables, reset } = usePrintAccessReviewMutation();

  // Once the printout is on the page. It leaves when the browser is done with it.
  useEffect(() => {
    if (!data) return undefined;
    window.addEventListener('afterprint', reset);
    window.print();
    return () => window.removeEventListener('afterprint', reset);
  }, [data, reset]);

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
      {data ? (
        <AccessReviewPrintout emptyText={t(getEmptyReviewTextKey(variables))} printout={data} />
      ) : null}
    </>
  );
};
