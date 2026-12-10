import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { sessionOptions } from '@/features/auth';
import { renderWithProviders, server, sessionUserFixture } from '@/test-utils';

import { PartnerListMoreMenu } from './partner-list-more-menu';

const VIEW_PARTNERS = composePermissionCode(EAuditModule.Fin03, EPermissionAction.View);

/** The menu as the partner list shows it: the session is read before the page (RequireAuth). */
const renderMenu = async (permissions: string[] = []) => {
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...sessionUserFixture, permissions }),
    ),
  );
  const result = renderWithProviders(<PartnerListMoreMenu />, { route: '/catalogs/partners' });
  await result.queryClient.query(sessionOptions);
  return result;
};

/** Counts the reads of the merge suggestions, leaving the answer to the default handler. */
const countSuggestionReads = (): (() => number) => {
  let count = 0;
  server.use(
    http.get('*/partner-merge-suggestions', () => {
      count += 1;
    }),
  );
  return () => count;
};

const menuItemNames = (): (string | null)[] =>
  screen.getAllByRole('menuitem').map((item) => item.textContent);

describe('PartnerListMoreMenu', () => {
  it('opens the Excel import from the "…" button', async () => {
    const { router } = await renderMenu();

    await userEvent.click(screen.getByRole('button', { name: 'More actions' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Import from Excel' }));

    expect(router.state.location.pathname).toBe('/catalogs/partners/import');
  });

  it('puts the merge suggestions first, with how many wait, for a user who may view partners', async () => {
    const { router } = await renderMenu([VIEW_PARTNERS]);

    await userEvent.click(screen.getByRole('button', { name: 'More actions' }));
    // The items mount when the menu opens, so the count comes after.
    const mergeSuggestions = await screen.findByRole('menuitem', {
      name: 'Merge suggestions (3)',
    });
    expect(menuItemNames()).toEqual(['Merge suggestions (3)', 'Import from Excel']);

    await userEvent.click(mergeSuggestions);
    expect(router.state.location.pathname).toBe('/catalogs/partners/merge-suggestions');
  });

  it('leaves the merge suggestions out, uncounted, for a user who may not view partners', async () => {
    const suggestionReads = countSuggestionReads();
    const { queryClient } = await renderMenu([]);

    await userEvent.click(screen.getByRole('button', { name: 'More actions' }));
    // A count asked on opening would be on its way: let it end before counting the reads.
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));

    expect(menuItemNames()).toEqual(['Import from Excel']);
    expect(suggestionReads()).toBe(0);
  });
});
