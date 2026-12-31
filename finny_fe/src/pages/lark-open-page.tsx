import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';

import { ErrorState, ListSkeleton, NotFoundState, PageTitle } from '@/components/common';
import { NoticeOpening } from '@/features/notice';

/** Placeholder rows while the server finds the record. */
const LOADING_ROWS = 2;

/**
 * The page a button "Mở trong Finny" of a Lark message opens (FIN-04 UC-04 A1, A10). It asks no
 * cell: whoever is signed in may press the button, and their right on the record decides what
 * they see. Someone not signed in logs in first, then comes back here.
 */
export const LarkOpenPage = () => {
  const { t } = useTranslation('notice');
  const { id } = useParams();
  if (!id) return <NotFoundState />;

  return (
    <>
      <PageTitle title={t('opening.crumb')} />
      <NoticeOpening
        key={id}
        loading={<ListSkeleton rows={LOADING_ROWS} />}
        noticeId={id}
        renderError={({ onRetry, requestId, error }) => (
          <ErrorState error={error} onRetry={onRetry} requestId={requestId} />
        )}
      />
    </>
  );
};
