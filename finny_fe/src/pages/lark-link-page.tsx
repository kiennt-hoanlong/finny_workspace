import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { LarkLinkReturn, LarkLinkScreen } from '@/features/lark-link';

import type { ReactNode } from 'react';

/** Placeholder rows while the link of the user loads. */
const LOADING_ROWS = 2;

const LarkLinkFrame = ({ children }: { children?: ReactNode }) => {
  const { t } = useTranslation('larkLink');

  return (
    <>
      <PageTitle title={t('title')} />
      <LarkLinkScreen
        loading={<ListSkeleton rows={LOADING_ROWS} />}
        renderError={({ onRetry, requestId, error }) => (
          <ErrorState error={error} onRetry={onRetry} requestId={requestId} />
        )}
      >
        {children}
      </LarkLinkScreen>
    </>
  );
};

/**
 * "Liên kết tài khoản Lark" of the account menu (FIN-04 UC-03). It asks no cell: every signed-in
 * user who has not resigned links their own Lark account here, with a company or not.
 */
export const LarkLinkPage = () => <LarkLinkFrame />;

/** The same screen where Lark sends the person back, with the round to confirm over it. */
export const LarkLinkReturnPage = () => (
  <LarkLinkFrame>
    <LarkLinkReturn />
  </LarkLinkFrame>
);
