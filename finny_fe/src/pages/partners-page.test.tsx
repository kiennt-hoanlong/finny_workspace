import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { authKeys } from '@/features/auth';
import { hoanLongFixture, renderWithProviders, server, sessionUserFixture } from '@/test-utils';

import { PartnersPage } from './partners-page';

/** Signs in with View on FIN-03 and `actions`, at a company that is active unless said. */
const beSignedInWith = (actions: EPermissionAction[], isCompanyActive = true): void => {
  const permissions = [EPermissionAction.View, ...actions].map((action) =>
    composePermissionCode(EAuditModule.Fin03, action),
  );
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({
        ...sessionUserFixture,
        activeCompany: { ...hoanLongFixture, isActive: isCompanyActive },
        permissions,
      }),
    ),
  );
};

/** The page once the session is known, as RequireAuth shows it. */
const renderPage = async () => {
  const view = renderWithProviders(<PartnersPage />, { route: '/catalogs/partners' });
  await waitFor(() =>
    expect(view.queryClient.getQueryState(authKeys.session)?.status).toBe('success'),
  );
  return view;
};

describe('PartnersPage, the way to the Excel import (QT-19 c)', () => {
  it('offers the import to whoever may create partners, with the rows awaiting a choice', async () => {
    beSignedInWith([EPermissionAction.Create]);
    await renderPage();

    expect(
      await screen.findByRole('link', { name: 'Import from Excel (1 row awaiting a choice)' }),
    ).toHaveAttribute('href', '/catalogs/partners/import');
    expect(screen.getByRole('button', { name: 'More actions' })).toBeVisible();
  });

  it.each([
    { who: 'a user who may only view partners', actions: [], isCompanyActive: true },
    {
      who: 'a user whose working company is inactive',
      actions: [EPermissionAction.Create],
      isCompanyActive: false,
    },
  ])('shows $who the merge suggestions, not the import: title row and "…" menu', async (user) => {
    beSignedInWith(user.actions, user.isCompanyActive);
    await renderPage();

    expect(screen.queryByRole('link', { name: /^Import from Excel/ })).not.toBeInTheDocument();
    expect(await screen.findByRole('link', { name: /^Merge suggestions/ })).toHaveAttribute(
      'href',
      '/catalogs/partners/merge-suggestions',
    );
    await userEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    expect(await screen.findByRole('menuitem', { name: /^Merge suggestions/ })).toBeVisible();
    expect(screen.queryByRole('menuitem', { name: /^Import from Excel/ })).not.toBeInTheDocument();
  });
});
