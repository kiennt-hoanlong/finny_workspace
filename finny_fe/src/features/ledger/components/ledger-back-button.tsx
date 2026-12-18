import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';

import { isTraced } from '@/features/journal';
import { Button } from '@mindra-ui';

/**
 * "Quay lại" of a page a trace opened (FIN-13 chốt 1.1, design 4.9-02): one step back in the
 * history, to the figure or the row the reader came from, its filters as they were.
 */
export const LedgerBackButton = () => {
  const { t } = useTranslation('ledger');
  const { state } = useLocation();
  const navigate = useNavigate();

  if (!isTraced(state)) return null;
  return (
    <Button
      variant="outline"
      onClick={() => {
        void navigate(-1);
      }}
    >
      {t('action.back')}
    </Button>
  );
};
