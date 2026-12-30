import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EAuditObjectType,
  ECompanyRole,
  EPartnerStatus,
  EPermissionAction,
} from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import { partnerKeys } from '@/features/partner';
import {
  hoanLongFixture,
  partnerCodeChangeFixture,
  partnerFixture,
  renderWithProviders,
  server,
  signInWith,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';

import { PartnerCodeChangePage } from './partner-code-change-page';
import { PartnerCommandPage } from './partner-command-page';
import { PartnerDetailPage } from './partner-detail-page';

import type { IPartner, IPartnerCodeChange } from '@finny/shared';

const VIEW = composePermissionCode(EAuditModule.Fin03, EPermissionAction.View);
const UPDATE = composePermissionCode(EAuditModule.Fin03, EPermissionAction.Update);

/** DT00126 of design 4.10, whose code `partnerCodeChangeFixture` changes to DT00200. */
const partner: IPartner = {
  ...partnerFixture,
  ...partnerCodeChangeFixture.partner,
};

const PARTNER = `/catalogs/partners/${partner.id}`;

/**
 * The partner page, and the page of the request it sends, in the words of design 4.10, for a
 * user who holds `permissions` at Hoàn Long: by default the Update cell that sends a request.
 */
const renderPartnerPage = (
  shown: IPartner = partner,
  permissions = [VIEW, UPDATE],
  { route = PARTNER, activeCompany = hoanLongFixture } = {},
) => {
  signInWith(permissions, activeCompany);
  server.use(http.get('*/partners/:id', () => HttpResponse.json(shown)));
  return renderWithProviders(
    <Routes>
      <Route element={<PartnerDetailPage />} path="catalogs/partners/:id" />
      <Route
        element={<PartnerCommandPage command="changeCode" />}
        path="catalogs/partners/:id/change-code"
      />
      <Route element={<PartnerCodeChangePage />} path="catalogs/partners/code-changes/:changeId" />
    </Routes>,
    { locale: 'vi', route },
  );
};

/** The request of the partner that waits for approval, whoever sent it: `null` for none. */
const answerPending = (change: IPartnerCodeChange | null): void => {
  server.use(http.get('*/partners/:id/code-changes/pending', () => HttpResponse.json(change)));
};
const letRequestWait = (): void => answerPending(partnerCodeChangeFixture);

/** Fills in the send dialog, then sends. */
const sendFrom = async (dialog: HTMLElement): Promise<void> => {
  await userEvent.type(within(dialog).getByLabelText('Mã mới'), 'DT00200');
  await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Khớp mã trên hợp đồng');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Gửi duyệt' }));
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

    expect(await within(dialog).findByText('Chưa nhập Lý do. Hãy nhập Lý do')).toBeInTheDocument();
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
    expect(screen.getByRole('button', { name: 'Rút đề nghị' })).toBeInTheDocument();
  });

  it('keeps the dialog, which says who deleted the partner meanwhile (MSG-CHUNG-10)', async () => {
    stubViewportWidth(1440);
    renderPartnerPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Đổi mã' }));
    server.use(
      http.post('*/partners/:id/code-changes', () => {
        const mentions = [
          EAuditObjectType.Partner,
          'DT00126',
          '',
          'Trần Thị Bình',
          ECompanyRole.Accountant,
          '2027-01-12T03:05:00.000Z',
        ];
        return HttpResponse.json({ code: EApiErrorCode.RecordRemoved, mentions }, { status: 409 });
      }),
      http.get('*/partners/:id', () =>
        HttpResponse.json({ code: EApiErrorCode.NotFound }, { status: 404 }),
      ),
    );

    const dialog = screen.getByRole('dialog', { name: 'Đổi mã đối tác' });
    await sendFrom(dialog);

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Đối tác DT00126 đã được Trần Thị Bình, Kế toán, xóa lúc 10:05 12/01/2027. Hãy tải lại trang',
    );
    expect(within(dialog).getByLabelText('Lý do')).toHaveValue('Khớp mã trên hợp đồng');
    expect(screen.queryByText(/^Không tìm thấy/)).not.toBeInTheDocument();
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
    letRequestWait();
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
    letRequestWait();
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

describe('the address of "Đổi mã" (UC 4.10)', () => {
  const WAITING = 'Có yêu cầu đổi mã DT00126 thành DT00200 đang chờ duyệt';
  const openAddress = (activeCompany = hoanLongFixture) =>
    renderPartnerPage(partner, [VIEW, UPDATE], { route: `${PARTNER}/change-code`, activeCompany });

  beforeEach(() => {
    stubViewportWidth(1440);
  });

  it('opens the dialog by itself, and "Hủy" leads to the page of the partner', async () => {
    const bodies = watchSentRequests();
    const { router } = openAddress();

    const dialog = await screen.findByRole('dialog', { name: 'Đổi mã đối tác' });
    expect(within(dialog).getByLabelText('Mã hiện tại')).toHaveValue('DT00126');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(PARTNER));
    // Back does not open the dialog again.
    expect(router.state.historyAction).toBe('REPLACE');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Đổi mã' })).toBeEnabled();
    expect(bodies).toEqual([]);
  });

  it('sends the request, then opens it', async () => {
    const bodies = watchSentRequests();
    const { router } = openAddress();

    await sendFrom(await screen.findByRole('dialog', { name: 'Đổi mã đối tác' }));

    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/catalogs/partners/code-changes/pcc-1'),
    );
    // Back from the request does not open the dialog again.
    expect(router.state.historyAction).toBe('REPLACE');
    expect(bodies).toEqual([{ newCode: 'DT00200', reason: 'Khớp mã trên hợp đồng' }]);
  });

  it('shows the page once it knows whether a request waits, so nothing is begun under it', async () => {
    const pending = Promise.withResolvers<undefined>();
    server.use(
      http.get('*/partners/:id/code-changes/pending', async () => {
        await pending.promise;
        return HttpResponse.json(null);
      }),
    );
    const { container, queryClient } = openAddress();
    await waitFor(() =>
      expect(queryClient.getQueryData(partnerKeys.detail(partner.id))).toBeDefined(),
    );

    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();

    pending.resolve(undefined);
    expect(await screen.findByRole('dialog', { name: 'Đổi mã đối tác' })).toBeInTheDocument();
  });

  it.each([
    ['opens nothing over a request sent since the page last read', null, partnerCodeChangeFixture],
    ['opens the dialog once the request last read is decided', partnerCodeChangeFixture, null],
  ])('%s', async (_case, before, now) => {
    answerPending(before);
    const { router, queryClient } = renderPartnerPage();
    // As in the app, where what was read a moment ago passes for fresh.
    queryClient.setQueryDefaults(partnerKeys.all, { staleTime: Infinity });
    await screen.findByRole('button', { name: 'Đổi mã' });
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));

    answerPending(now);
    await act(async () => router.navigate(`${PARTNER}/change-code`));

    expect(await screen.findByRole('button', { name: 'Đổi mã' })).toBeInTheDocument();
    expect(screen.queryAllByRole('dialog', { name: 'Đổi mã đối tác' })).toHaveLength(now ? 0 : 1);
    expect(screen.queryAllByText(WAITING)).toHaveLength(now ? 1 : 0);
  });

  it('opens the dialog though the waiting request cannot be read: the server checks again', async () => {
    server.use(
      http.get('*/partners/:id/code-changes/pending', () => HttpResponse.json({}, { status: 500 })),
    );
    openAddress();

    expect(await screen.findByRole('dialog', { name: 'Đổi mã đối tác' })).toBeInTheDocument();
  });

  it('opens nothing while a request waits, which the page tells (3c)', async () => {
    letRequestWait();
    const { queryClient } = openAddress();

    expect(await screen.findByText(WAITING)).toBeInTheDocument();
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Đổi mã' })).toBeDisabled();
  });

  it('opens nothing while the working company is inactive', async () => {
    const { queryClient } = openAddress({ ...hoanLongFixture, isActive: false });

    expect(await screen.findByRole('heading', { level: 1, name: /^DT00126/ })).toBeInTheDocument();
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps what is being filled in when someone else sends a request meanwhile', async () => {
    const { queryClient } = openAddress();
    await userEvent.type(await screen.findByLabelText('Mã mới'), 'DT00300');

    letRequestWait();
    await act(async () => queryClient.refetchQueries({ type: 'active' }));

    expect(await screen.findByText(WAITING)).toBeInTheDocument();
    expect(screen.getByLabelText('Mã mới')).toHaveValue('DT00300');
  });
});
