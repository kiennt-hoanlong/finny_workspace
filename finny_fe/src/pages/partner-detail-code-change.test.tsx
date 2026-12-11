import {
  composePermissionCode,
  EAuditModule,
  EPartnerStatus,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import {
  partnerCodeChangeFixture,
  partnerFixture,
  renderWithProviders,
  server,
  sessionUserFixture,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';

import { PartnerCodeChangePage } from './partner-code-change-page';
import { PartnerDetailPage } from './partner-detail-page';

import type { IPartner } from '@finny/shared';

const VIEW = composePermissionCode(EAuditModule.Fin03, EPermissionAction.View);
const UPDATE = composePermissionCode(EAuditModule.Fin03, EPermissionAction.Update);

/** DT00126 of design 4.10, whose code `partnerCodeChangeFixture` changes to DT00200. */
const partner: IPartner = {
  ...partnerFixture,
  ...partnerCodeChangeFixture.partner,
};

/**
 * The partner page, and the page of the request it sends, in the words of design 4.10, for a
 * user who holds `permissions` at Hoàn Long: by default the Update cell that sends a request.
 */
const renderPartnerPage = (shown: IPartner = partner, permissions = [VIEW, UPDATE]) => {
  server.use(
    http.get('*/partners/:id', () => HttpResponse.json(shown)),
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...sessionUserFixture, permissions }),
    ),
  );
  return renderWithProviders(
    <Routes>
      <Route element={<PartnerDetailPage />} path="catalogs/partners/:id" />
      <Route element={<PartnerCodeChangePage />} path="catalogs/partners/code-changes/:changeId" />
    </Routes>,
    { locale: 'vi', route: `/catalogs/partners/${partner.id}` },
  );
};

/** Keeps the body of every request sent for the partner's code. */
const watchSentRequests = () => {
  const bodies: unknown[] = [];
  server.events.on('request:start', ({ request }) => {
    if (request.method !== 'POST' || !request.url.endsWith('/code-changes')) return;
    void request
      .clone()
      .json()
      .then((body) => bodies.push(body));
  });
  return bodies;
};

beforeAll(stubModalDialogs);

afterEach(() => {
  server.events.removeAllListeners();
  vi.unstubAllGlobals();
});

describe('"Đổi mã" on the partner page', () => {
  it('sends a request from the button on a desktop, then opens it (P0-T15-S1)', async () => {
    stubViewportWidth(1440);
    const bodies = watchSentRequests();
    const { router } = renderPartnerPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Đổi mã' }));
    const dialog = screen.getByRole('dialog', { name: 'Đổi mã đối tác' });
    expect(within(dialog).getByLabelText('Mã hiện tại')).toHaveValue('DT00126');
    await userEvent.type(within(dialog).getByLabelText('Mã mới'), 'dt00200');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Gửi duyệt' }));

    expect(
      await within(dialog).findByText('Chưa nhập lý do đổi mã. Hãy nhập lý do'),
    ).toBeInTheDocument();
    expect(bodies).toEqual([]);

    await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Khớp mã trên hợp đồng');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Gửi duyệt' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Yêu cầu đổi mã' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/catalogs/partners/code-changes/pcc-1');
    expect(bodies).toEqual([{ newCode: 'DT00200', reason: 'Khớp mã trên hợp đồng' }]);
    expect(screen.getByRole('heading', { level: 1 }).nextElementSibling).toHaveTextContent(
      'Chờ duyệt',
    );
    expect(screen.getByRole('button', { name: 'Rút yêu cầu' })).toBeInTheDocument();
  });

  it('opens the dialog from "…" on a tablet, and "Hủy" closes it', async () => {
    stubViewportWidth(768);
    const bodies = watchSentRequests();
    renderPartnerPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Thao tác khác' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Đổi mã' }));
    const dialog = screen.getByRole('dialog', { name: 'Đổi mã đối tác' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(bodies).toEqual([]);
  });

  it('is locked while a request waits, which the page tells and leads to (UC 4.10 3c)', async () => {
    stubViewportWidth(1440);
    server.use(
      http.get('*/partners/:id/code-changes/pending', () =>
        HttpResponse.json(partnerCodeChangeFixture),
      ),
    );
    renderPartnerPage();

    expect(
      await screen.findByText('Có yêu cầu đổi mã DT00126 thành DT00200 đang chờ duyệt'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Xem yêu cầu' })).toHaveAttribute(
      'href',
      '/catalogs/partners/code-changes/pcc-1',
    );
    expect(screen.getByRole('button', { name: 'Đổi mã' })).toBeDisabled();
  });

  it('is not offered without the Update cell of FIN-03; a waiting request still shows', async () => {
    stubViewportWidth(1440);
    server.use(
      http.get('*/partners/:id/code-changes/pending', () =>
        HttpResponse.json(partnerCodeChangeFixture),
      ),
    );
    renderPartnerPage(partner, [VIEW]);

    expect(
      await screen.findByText('Có yêu cầu đổi mã DT00126 thành DT00200 đang chờ duyệt'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Đổi mã' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Thao tác khác' })).not.toBeInTheDocument();
  });

  it('is not offered for a merged partner', async () => {
    stubViewportWidth(1440);
    renderPartnerPage({
      ...partner,
      status: EPartnerStatus.Merged,
      mergedInto: { id: 'pt-9', code: 'DT00125', name: 'Công ty CP In Hoa Sen Mới' },
    });

    // The notice's full sentence (UC 4.3 1a names the partner kept) is checked by its own tests.
    expect(await screen.findByText(/^Đối tác này đã gộp vào/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Đổi mã' })).not.toBeInTheDocument();
  });
});
