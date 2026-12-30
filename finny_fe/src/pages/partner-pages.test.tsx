import { EApiErrorCode, EPartnerStatus, EPermissionAction, maskPartnerNumber } from '@finny/shared';
import { onlineManager } from '@tanstack/react-query';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import { APP_NAME } from '@/constants';
import { partnerKeys } from '@/features/partner';
import {
  fin03Cells,
  individualPartnerFixture,
  partnerFixture,
  renderWithProviders,
  server,
  signInWith,
  stubViewportWidth,
} from '@/test-utils';

import { EditPartnerPage } from './edit-partner-page';
import { NewPartnerPage } from './new-partner-page';
import { PartnerDetailPage } from './partner-detail-page';
import { RouteError } from './route-error';

import type { IPartner } from '@finny/shared';

/** The three pages on the paths, and under the error boundary, that the router gives them. */
const renderAt = (route: string) =>
  renderWithProviders(
    <Routes>
      <Route element={<p>partner list</p>} path="catalogs/partners" />
      <Route element={<NewPartnerPage />} path="catalogs/partners/new" />
      <Route element={<PartnerDetailPage />} path="catalogs/partners/:id" />
      <Route element={<EditPartnerPage />} path="catalogs/partners/:id/edit" />
    </Routes>,
    { route, errorElement: <RouteError /> },
  );

const answerPartner = (partner: IPartner): void => {
  server.use(http.get('*/partners/:id', () => HttpResponse.json(partner)));
};

const mergedPartner: IPartner = {
  ...partnerFixture,
  status: EPartnerStatus.Merged,
  mergedInto: { id: 'pt-9', code: 'NCC0009', name: 'An Phat Group' },
};

afterEach(() => {
  vi.unstubAllGlobals();
  onlineManager.setOnline(true);
});

describe('NewPartnerPage', () => {
  beforeEach(() => {
    signInWith(fin03Cells(EPermissionAction.Create));
  });

  it('shows the form under its title, with the way back to the list', async () => {
    renderAt('/catalogs/partners/new');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Add partner' }),
    ).toBeInTheDocument();
    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(breadcrumb).getByText('Catalogs')).toBeInTheDocument();
    expect(within(breadcrumb).getByRole('link', { name: 'Partner directory' })).toHaveAttribute(
      'href',
      '/catalogs/partners',
    );
    expect(within(breadcrumb).getByText('Add partner')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('region', { name: 'Partner details' })).toBeInTheDocument();
    await waitFor(() => expect(document.title).toContain('Add partner'));
  });

  it('opens the partner it has just created (P0-T06-S1)', async () => {
    // No partner looks like this one (QT-21): it is created at once.
    server.use(http.post('*/partners/duplicate-suggestions', () => HttpResponse.json([])));
    const { router } = renderAt('/catalogs/partners/new');

    await userEvent.type(await screen.findByLabelText('Partner code'), 'ncc0001');
    await userEvent.type(screen.getByLabelText('Partner name'), 'An Phat Paper Co., Ltd');
    await userEvent.type(screen.getByLabelText('Tax code'), '0101234567');
    await userEvent.click(screen.getByLabelText('Is a supplier'));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'NCC0001 An Phat Paper Co., Ltd' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/catalogs/partners/pt-1');
  });
});

describe('PartnerDetailPage', () => {
  it('shows the partner named by the URL (P0-T06-S3)', async () => {
    const ids: unknown[] = [];
    server.use(
      http.get('*/partners/:id', ({ params }) => {
        ids.push(params.id);
        return HttpResponse.json(partnerFixture);
      }),
    );
    renderAt('/catalogs/partners/pt-1');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'NCC0001 An Phat Paper Co., Ltd' }),
    ).toBeInTheDocument();
    expect(ids).toEqual(['pt-1']);
    expect(screen.getByRole('link', { name: 'Partner directory' })).toHaveAttribute(
      'href',
      '/catalogs/partners',
    );
    expect(screen.getByRole('region', { name: 'General information' })).toBeInTheDocument();
    expect(screen.queryByText(/^This partner was merged into/)).not.toBeInTheDocument();
    await waitFor(() => expect(document.title).toContain('NCC0001 An Phat Paper Co., Ltd'));
  });

  it('says where a merged partner went, and offers no edit', async () => {
    answerPartner(mergedPartner);
    renderAt('/catalogs/partners/pt-1');

    expect(await screen.findByRole('link', { name: 'Open NCC0009 An Phat Group' })).toHaveAttribute(
      'href',
      '/catalogs/partners/pt-9',
    );
    expect(
      screen.getByText('This partner was merged into NCC0009 An Phat Group'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();
  });

  // An old link to a partner deleted since: the backend still knows the code it had.
  it.each([
    ['the partner was deleted', 404, EApiErrorCode.NotFound, ['DT00019'], 'Partner DT00019'],
    ['no partner has the id', 404, EApiErrorCode.NotFound, [], 'This partner'],
    ['the id is not one a partner can have', 400, EApiErrorCode.BadRequest, [], 'This partner'],
  ])('says so when %s (MSG-CHUNG-11)', async (_case, status, code, mentions, subject) => {
    server.use(http.get('*/partners/:id', () => HttpResponse.json({ code, mentions }, { status })));
    renderAt('/catalogs/partners/nope');

    expect(
      await screen.findByRole('heading', {
        name: `${subject} was not found. Go back to the list and pick again`,
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to the partner list' })).toHaveAttribute(
      'href',
      '/catalogs/partners',
    );
    expect(document.title).toBe('Finny');
  });

  it('says that the connection was lost when opened offline, and shows the partner after', async () => {
    onlineManager.setOnline(false);
    renderAt('/catalogs/partners/pt-1');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not connect to Finny. Check the network, then press Reload',
    );

    act(() => onlineManager.setOnline(true));

    expect(await screen.findByRole('heading', { level: 1, name: /^NCC0001/ })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  describe('when the server fails', () => {
    beforeEach(() => {
      // React Router reports what the boundary caught; that is the point of this test.
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    // "Try again" of `RouteError` reloads the page (`navigate(0)`). The in-memory router of
    // the tests does not reload, so the test stops at the button.
    it('leaves the failure to the error boundary, with its request id (P0-T21-S2)', async () => {
      const answer = vi.fn(() =>
        HttpResponse.json(
          { code: EApiErrorCode.Internal, message: 'boom', requestId: 'req-42' },
          { status: 500 },
        ),
      );
      server.use(http.get('*/partners/:id', answer));
      renderAt('/catalogs/partners/pt-1');

      expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
      expect(screen.getByText('Request ID: req-42')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
      expect(answer).toHaveBeenCalledTimes(1);
    });
  });
});

describe('EditPartnerPage', () => {
  beforeEach(() => {
    signInWith(fin03Cells(EPermissionAction.Update));
  });

  it('saves a change made from the detail page, which then shows it (P0-T06-S4)', async () => {
    // A desktop, where "Edit" is a button of the title row.
    stubViewportWidth(1440);
    const renamed: IPartner = { ...partnerFixture, name: 'An Phat Paper JSC' };
    server.use(
      http.patch('*/partners/:id', () => {
        // The page reads the partner again after the save.
        answerPartner(renamed);
        return HttpResponse.json(renamed);
      }),
    );
    const { router } = renderAt('/catalogs/partners/pt-1');

    await userEvent.click(await screen.findByRole('link', { name: 'Edit' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Edit partner' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/catalogs/partners/pt-1/edit');
    expect(screen.getByText('Edit partner', { selector: '[aria-current="page"]' })).toBeVisible();

    const name = screen.getByLabelText('Partner name');
    await userEvent.clear(name);
    await userEvent.type(name, 'An Phat Paper JSC');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'NCC0001 An Phat Paper JSC' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/catalogs/partners/pt-1');
  });

  it('fills the form again for another partner read before', async () => {
    const other: IPartner = { ...partnerFixture, id: 'pt-2', code: 'NCC0002', name: 'Minh An' };
    server.use(
      http.get('*/partners/:id', ({ params }) =>
        HttpResponse.json(params.id === other.id ? other : partnerFixture),
      ),
    );
    const { router } = renderAt('/catalogs/partners/pt-2/edit');
    await screen.findByDisplayValue('Minh An');
    await act(async () => router.navigate('/catalogs/partners/pt-1/edit'));
    await screen.findByDisplayValue('An Phat Paper Co., Ltd');

    // Read before, so it shows at once: the form of the first partner may not stay under it.
    await act(async () => router.navigate('/catalogs/partners/pt-2/edit'));

    expect(await screen.findByLabelText('Partner name')).toHaveValue('Minh An');
    expect(screen.getByLabelText('Partner code')).toHaveValue('NCC0002');
  });

  it('checks the save against the partner as the form was filled, not a newer read in the background', async () => {
    const savedSince = '2026-01-02T00:00:00.000Z';
    const bodies: unknown[] = [];
    server.use(
      http.patch('*/partners/:id', async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json(partnerFixture);
      }),
    );
    answerPartner(partnerFixture);
    const { queryClient } = renderAt('/catalogs/partners/pt-1/edit');
    const name = await screen.findByLabelText('Partner name');

    // Someone else saves the partner, and the page reads it again in the background, as it does
    // when the tab comes back into focus.
    answerPartner({ ...partnerFixture, phone: '0243 999 8888', updatedAt: savedSince });
    await queryClient.invalidateQueries({ queryKey: partnerKeys.detail('pt-1') });
    expect(queryClient.getQueryData(partnerKeys.detail('pt-1'))).toMatchObject({
      updatedAt: savedSince,
    });

    await userEvent.clear(name);
    await userEvent.type(name, 'An Phat Paper JSC');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toMatchObject({
      name: 'An Phat Paper JSC',
      expectedUpdatedAt: partnerFixture.updatedAt,
    });
  });

  it('checks the numbers of a person against the masks the form was filled with, not a newer read', async () => {
    const bodies: unknown[] = [];
    server.use(
      http.patch('*/partners/:id', async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json({ code: EApiErrorCode.RecordChanged }, { status: 409 });
      }),
    );
    answerPartner(individualPartnerFixture);
    const { queryClient } = renderAt(`/catalogs/partners/${individualPartnerFixture.id}/edit`);
    const phone = await screen.findByLabelText('Phone');

    // Someone else types new numbers for the person, and the page reads the partner again in the
    // background: the numbers come with new masks (QT-34 a).
    const readSince: IPartner = {
      ...individualPartnerFixture,
      taxCode: maskPartnerNumber('8012349999'),
      identityNo: maskPartnerNumber('001090019999'),
      updatedAt: '2026-01-02T00:00:00.000Z',
    };
    answerPartner(readSince);
    const detailKey = partnerKeys.detail(individualPartnerFixture.id);
    await queryClient.invalidateQueries({ queryKey: detailKey });
    expect(queryClient.getQueryData(detailKey)).toMatchObject({
      taxCode: readSince.taxCode,
      updatedAt: readSince.updatedAt,
    });

    await userEvent.type(phone, '0912 345 678');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    // The boxes left with the masks they were filled with stay valid and out of the body. The
    // server refuses the save for the newer one, and the page says so: no box asks for a number.
    expect(
      await screen.findByText('Someone else changed this data. Reload the page'),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('This number still has * signs. Type the whole number'),
    ).not.toBeInTheDocument();
    expect(bodies).toHaveLength(1);
    expect(bodies[0]).toMatchObject({
      phone: '0912 345 678',
      expectedUpdatedAt: individualPartnerFixture.updatedAt,
    });
    expect(bodies[0]).not.toHaveProperty('taxCode');
    expect(bodies[0]).not.toHaveProperty('identityNo');
  });

  it('opens no form on a merged partner, and says where to edit instead (UC 4.2 S2a)', async () => {
    answerPartner(mergedPartner);
    renderAt('/catalogs/partners/pt-1/edit');

    expect(
      await screen.findByText(
        'Partner NCC0001 is Merged, so it cannot be edited. Do this on the partner kept, NCC0009',
      ),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Open NCC0009 An Phat Group' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Edit partner' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
  });

  describe('of a partner merged while the form is open (UC 4.2 S2a)', () => {
    const MERGED =
      'Partner NCC0001 is Merged, so it cannot be edited. Do this on the partner kept, NCC0009';

    /** The form of the partner in use, whose page reads it again once `type` is done with it. */
    const openThenMerge = async (type: (name: HTMLElement) => Promise<void>) => {
      answerPartner(partnerFixture);
      const { queryClient } = renderAt('/catalogs/partners/pt-1/edit');
      await type(await screen.findByLabelText('Partner name'));
      answerPartner(mergedPartner);
      await act(async () =>
        queryClient.invalidateQueries({ queryKey: partnerKeys.detail('pt-1') }),
      );
    };

    it('puts the form away while nothing is typed', async () => {
      await openThenMerge(async () => undefined);

      expect(await screen.findByText(MERGED)).toBeVisible();
      expect(screen.queryByLabelText('Partner name')).not.toBeInTheDocument();
    });

    it('keeps what was typed, and tells it on "Save"', async () => {
      server.use(
        http.patch('*/partners/:id', () =>
          HttpResponse.json(
            { code: EApiErrorCode.PartnerMerged, mentions: ['NCC0001', 'NCC0009'] },
            { status: 409 },
          ),
        ),
      );
      await openThenMerge(async (name) => {
        await userEvent.clear(name);
        await userEvent.type(name, 'An Phat Paper JSC');
      });

      expect(screen.queryByText(MERGED)).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Save' }));

      expect(await screen.findByText(MERGED)).toBeVisible();
      expect(screen.getByLabelText('Partner name')).toHaveValue('An Phat Paper JSC');
    });
  });

  it('keeps the name of the app in the tab while the partner is read', async () => {
    server.use(http.get('*/partners/:id', async () => delay('infinite')));
    renderAt('/catalogs/partners/pt-1/edit');

    await waitFor(() => expect(document.title).toBe(APP_NAME));
  });

  it('says that a partner deleted since is not there (MSG-CHUNG-11)', async () => {
    server.use(
      http.get('*/partners/:id', () =>
        HttpResponse.json({ code: EApiErrorCode.NotFound, mentions: ['DT00019'] }, { status: 404 }),
      ),
    );
    renderAt('/catalogs/partners/pt-19/edit');

    expect(
      await screen.findByText('Partner DT00019 was not found. Go back to the list and pick again'),
    ).toBeInTheDocument();
  });
});
