import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { screen, waitFor } from '@testing-library/react';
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

  it('offers no import to a user who may only view partners', async () => {
    beSignedInWith([]);
    await renderPage();

    expect(screen.queryByRole('link', { name: /^Import from Excel/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'More actions' })).not.toBeInTheDocument();
  });

  it('offers no import while the working company is inactive', async () => {
    beSignedInWith([EPermissionAction.Create], false);
    await renderPage();

    expect(screen.queryByRole('link', { name: /^Import from Excel/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'More actions' })).not.toBeInTheDocument();
  });
});
