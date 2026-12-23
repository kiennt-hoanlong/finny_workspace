import { useTranslation } from 'react-i18next';

import { Button, Callout } from '@mindra-ui';

/** MSG-CHUNG-35: Finny did not answer a read; "Tải lại" asks again. */
export const MisaAccountLoadFailure = ({ onRetry }: { onRetry: () => void }) => {
  const { t } = useTranslation('misaAccount');

  return (
    <Callout title={t('error.loadFailed')} tone="destructive">
      <Button onClick={onRetry} type="button" variant="outline">
        {t('action.reload')}
      </Button>
    </Callout>
  );
};
