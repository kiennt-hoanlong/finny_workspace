import { PARTNERS_PATH } from '@/features/partner';
import {
  ChangePartnerCodePage,
  EditPartnerPage,
  ImportPartnersPage,
  NewPartnerPage,
  PartnerCodeChangePage,
  PartnerDetailPage,
  PartnerMergeSuggestionPage,
  PartnerMergeSuggestionsPage,
  PartnerPagesLayout,
  PartnersPage,
} from '@/pages';

import type { RouteObject } from 'react-router';

/** The partner directory (FIN-03), inside the frame of the app and its `LeaveGuard` (`router.tsx`). */
export const partnerPages: RouteObject[] = [
  {
    path: PARTNERS_PATH,
    children: [
      {
        // Every page of the directory needs View on FIN-03 (QT-19 a).
        element: <PartnerPagesLayout />,
        children: [
          { index: true, element: <PartnersPage /> },
          { path: 'new', element: <NewPartnerPage /> },
          { path: 'import', element: <ImportPartnersPage /> },
          { path: 'merge-suggestions', element: <PartnerMergeSuggestionsPage /> },
          { path: 'merge-suggestions/:suggestionId', element: <PartnerMergeSuggestionPage /> },
          { path: ':id', element: <PartnerDetailPage /> },
          { path: ':id/edit', element: <EditPartnerPage /> },
          { path: ':id/change-code', element: <ChangePartnerCodePage /> },
        ],
      },
      // A code-change request needs no cell of FIN-03: the CEO who approves it may not see the
      // directory (Q21).
      { path: 'code-changes/:changeId', element: <PartnerCodeChangePage /> },
    ],
  },
];
