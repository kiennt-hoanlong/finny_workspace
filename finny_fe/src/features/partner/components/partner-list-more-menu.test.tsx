import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { sessionOptions } from '@/features/auth';
import { renderWithProviders, server, sessionUserFixture } from '@/test-utils';

import { PartnerListMoreMenu } from './partner-list-more-menu';

/** The cells of FIN-03: View, then `actions`. */
const fin03Cells = (...actions: EPermissionAction[]): string[] =>
  [EPermissionAction.View, ...actions].map((action) =>
    composePermissionCode(EAuditModule.Fin03, action),
  );

/** The menu as the partner list shows it: the session is read before the page (RequireAuth). */
const renderMenu = async (permissions: string[]) => {
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...sessionUserFixture, permissions }),
    ),
  );
  const onOpenGroups = vi.fn();
  const result = renderWithProviders(<PartnerListMoreMenu onOpenGroups={onOpenGroups} />, {
    route: '/catalogs/partners',
  });
  await result.queryClient.query(sessionOptions);
  return { ...result, onOpenGroups };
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
    const { router } = await renderMenu(fin03Cells(EPermissionAction.Create));

    await userEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    await userEvent.click(screen.getByRole('menuitem', { name: /^Import from Excel/ }));

    expect(router.state.location.pathname).toBe('/catalogs/partners/import');
  });

  it('tells a user who may create partners how many rows await a choice', async () => {
    await renderMenu(fin03Cells(EPermissionAction.Create));

    await userEvent.click(await screen.findByRole('button', { name: 'More actions' }));

    expect(
      await screen.findByRole('menuitem', { name: 'Import from Excel (1 row awaiting a choice)' }),
    ).toBeVisible();
  });

  it('puts the merge suggestions first, with how many wait, for a user who may view partners', async () => {
    const { router } = await renderMenu(fin03Cells(EPermissionAction.Create));

    await userEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    // The items mount when the menu opens, so the count comes after.
    const mergeSuggestions = await screen.findByRole('menuitem', {
      name: 'Merge suggestions (3)',
    });
    expect(menuItemNames()).toEqual([
      'Merge suggestions (3)',
      expect.stringMatching(/^Import from Excel/),
    ]);

    await userEvent.click(mergeSuggestions);
    expect(router.state.location.pathname).toBe('/catalogs/partners/merge-suggestions');
  });

  it('opens "Nhóm đối tác" for a user who may update partners, after the merge suggestions (QT-35 b)', async () => {
    const { onOpenGroups } = await renderMenu(
      fin03Cells(EPermissionAction.Update, EPermissionAction.Create),
    );

    await userEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    expect(menuItemNames()).toEqual([
      expect.stringMatching(/^Merge suggestions/),
      'Partner groups',
      expect.stringMatching(/^Import from Excel/),
    ]);

    await userEvent.click(screen.getByRole('menuitem', { name: 'Partner groups' }));
    expect(onOpenGroups).toHaveBeenCalledTimes(1);
  });

  it('keeps the button for a user who may view but not create partners: the merge suggestions alone (QT-19 c)', async () => {
    await renderMenu(fin03Cells());

    await userEvent.click(await screen.findByRole('button', { name: 'More actions' }));

    await screen.findByRole('menuitem', { name: 'Merge suggestions (3)' });
    expect(menuItemNames()).toEqual(['Merge suggestions (3)']);
  });

  it('has no button, and counts no suggestions, for a user who may not view partners', async () => {
    const suggestionReads = countSuggestionReads();
    const { queryClient } = await renderMenu([]);
    // The menu renders again with the session it has just read.
    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));

    expect(screen.queryByRole('button', { name: 'More actions' })).not.toBeInTheDocument();
    expect(suggestionReads()).toBe(0);
  });
});
