import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { authKeys } from '@/features/auth';
import { renderWithProviders, server, sessionUserFixture } from '@/test-utils';

import { PartnerListMoreMenu } from './partner-list-more-menu';

/** Signs in with View on FIN-03 and `actions`. */
const beSignedInWith = (...actions: EPermissionAction[]): void => {
  const permissions = [EPermissionAction.View, ...actions].map((action) =>
    composePermissionCode(EAuditModule.Fin03, action),
  );
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...sessionUserFixture, permissions }),
    ),
  );
};

describe('PartnerListMoreMenu', () => {
  it('opens the Excel import from the "…" button', async () => {
    beSignedInWith(EPermissionAction.Create);
    const { router } = renderWithProviders(<PartnerListMoreMenu />, {
      route: '/catalogs/partners',
    });

    await userEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    await userEvent.click(screen.getByRole('menuitem', { name: /^Import from Excel/ }));

    expect(router.state.location.pathname).toBe('/catalogs/partners/import');
  });

  it('tells a user who may create partners how many rows await a choice', async () => {
    beSignedInWith(EPermissionAction.Create);
    renderWithProviders(<PartnerListMoreMenu />, { route: '/catalogs/partners' });

    await userEvent.click(await screen.findByRole('button', { name: 'More actions' }));

    expect(
      await screen.findByRole('menuitem', { name: 'Import from Excel (1 row awaiting a choice)' }),
    ).toBeVisible();
  });

  it('has no button for a user who may not import, its only item (QT-19 c)', async () => {
    beSignedInWith();
    const { queryClient } = renderWithProviders(<PartnerListMoreMenu />, {
      route: '/catalogs/partners',
    });

    await waitFor(() =>
      expect(queryClient.getQueryState(authKeys.session)?.status).toBe('success'),
    );
    expect(screen.queryByRole('button', { name: 'More actions' })).not.toBeInTheDocument();
  });
});
