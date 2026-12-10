import { EApiErrorCode, EPermissionAction } from '@finny/shared';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import { RequireAuth } from '@/features/auth';
import {
  fin03Cells,
  hoanLongFixture,
  partnerFixture,
  renderWithProviders,
  server,
  signInWith,
} from '@/test-utils';

import { EditPartnerPage } from './edit-partner-page';
import { NewPartnerPage } from './new-partner-page';
import { PartnerDetailPage } from './partner-detail-page';
import { RouteError } from './route-error';

const NO_ACCESS = "You don't have access to this page";

/**
 * The partner pages under the guard and the error boundary the router gives them: a page shows
 * once the session, and with it the cells of the user, is read.
 */
const renderAt = (route: string) =>
  renderWithProviders(
    <Routes>
      <Route element={<RequireAuth />}>
        <Route element={<NewPartnerPage />} path="catalogs/partners/new" />
        <Route element={<PartnerDetailPage />} path="catalogs/partners/:id" />
        <Route element={<EditPartnerPage />} path="catalogs/partners/:id/edit" />
      </Route>
    </Routes>,
    { route, errorElement: <RouteError /> },
  );

const findNoAccess = async () => screen.findByRole('heading', { name: NO_ACCESS });

describe('"Thêm đối tác" for the cells of the user (QT-19 c)', () => {
  it('opens for a user with Create on FIN-03', async () => {
    signInWith(fin03Cells(EPermissionAction.Create));
    renderAt('/catalogs/partners/new');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Add partner' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(NO_ACCESS)).not.toBeInTheDocument();
  });

  it('is closed to a user without Create, whatever else they hold', async () => {
    signInWith(
      fin03Cells(EPermissionAction.Update, EPermissionAction.Delete, EPermissionAction.Export),
    );
    renderAt('/catalogs/partners/new');

    expect(await findNoAccess()).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/');
    expect(screen.queryByRole('region', { name: 'Partner details' })).not.toBeInTheDocument();
  });

  it('still opens while the working company is inactive: only the cell decides', async () => {
    signInWith(fin03Cells(EPermissionAction.Create), { ...hoanLongFixture, isActive: false });
    renderAt('/catalogs/partners/new');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Add partner' }),
    ).toBeInTheDocument();
  });
});

describe('"Sửa đối tác" for the cells of the user (QT-19 d)', () => {
  it('opens for a user with Update on FIN-03', async () => {
    signInWith(fin03Cells(EPermissionAction.Update));
    renderAt('/catalogs/partners/pt-1/edit');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Edit partner' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Partner name')).toHaveValue(partnerFixture.name);
  });

  it('is closed to a user without Update, and does not read the partner', async () => {
    const readPartner = vi.fn(() => HttpResponse.json(partnerFixture));
    server.use(http.get('*/partners/:id', readPartner));
    signInWith(fin03Cells(EPermissionAction.Create, EPermissionAction.Delete));
    renderAt('/catalogs/partners/pt-1/edit');

    expect(await findNoAccess()).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
    expect(readPartner).not.toHaveBeenCalled();
  });

  it('still opens while the working company is inactive, and says why the save is refused', async () => {
    signInWith(fin03Cells(EPermissionAction.Update), { ...hoanLongFixture, isActive: false });
    server.use(
      http.patch('*/partners/:id', () =>
        HttpResponse.json({ code: EApiErrorCode.CompanyInactive }, { status: 403 }),
      ),
    );
    renderAt('/catalogs/partners/pt-1/edit');

    await userEvent.click(await screen.findByRole('button', { name: 'Save' }));

    const callout = await screen.findByRole('alert');
    expect(callout).toHaveTextContent('The partner was not saved');
    expect(callout).toHaveTextContent(
      'The company you work in is inactive. You can view, but not change anything.',
    );
  });
});

describe('the partner of the URL, when the backend refuses to show it', () => {
  it.each([
    ['/catalogs/partners/pt-1', EApiErrorCode.PermissionDenied],
    ['/catalogs/partners/pt-1', EApiErrorCode.Forbidden],
    ['/catalogs/partners/pt-1/edit', EApiErrorCode.PermissionDenied],
  ])('says %s is closed on a 403 %s, instead of the error page', async (route, code) => {
    signInWith(fin03Cells(EPermissionAction.Update));
    server.use(http.get('*/partners/:id', () => HttpResponse.json({ code }, { status: 403 })));
    renderAt(route);

    expect(await findNoAccess()).toBeInTheDocument();
    expect(screen.queryByText('Something went wrong')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
  });
});
