import {
  EApiErrorCode,
  EAuditObjectType,
  ECompanyRole,
  EPartnerStatus,
  EPermissionAction,
} from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import { sessionOptions } from '@/features/auth';
import {
  fin03Cells,
  hoanLongFixture,
  partnerFixture,
  renderWithProviders,
  server,
  signInWith,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';

import { PartnerCommandPage } from './partner-command-page';
import { PartnerDetailPage } from './partner-detail-page';
import { RouteError } from './route-error';

import type { IPartner } from '@finny/shared';

const PARTNER = '/catalogs/partners/pt-1';
const TITLE = `${partnerFixture.code} ${partnerFixture.name}`;
const FULL_CELLS = fin03Cells(
  EPermissionAction.Create,
  EPermissionAction.Update,
  EPermissionAction.Delete,
);

/** A server that keeps the status of the partner: each read answers with the one saved last. */
const keepPartner = (): void => {
  let partner: IPartner = partnerFixture;
  server.use(
    http.get('*/partners/:id', () => HttpResponse.json(partner)),
    http.patch('*/partners/:id', async ({ request }) => {
      const { status } = (await request.json()) as Pick<IPartner, 'status'>;
      partner = { ...partner, status };
      return HttpResponse.json({ ...partner, createdMergeSuggestions: [] });
    }),
  );
};

/** The page of NCC0001 on a desktop, once the partner, its cards and the session are read. */
const openPage = async (
  cells = FULL_CELLS,
  { route = PARTNER, activeCompany = hoanLongFixture } = {},
) => {
  signInWith(cells, activeCompany);
  const result = renderWithProviders(
    <Routes>
      <Route element={<PartnerDetailPage />} path="catalogs/partners/:id" />
      <Route
        element={<PartnerCommandPage command="deactivate" />}
        path="catalogs/partners/:id/deactivate"
      />
      <Route
        element={<PartnerCommandPage command="delete" />}
        path="catalogs/partners/:id/delete"
      />
      <Route element={<p>the list</p>} path="catalogs/partners" />
    </Routes>,
    { route, locale: 'vi', errorElement: <RouteError /> },
  );
  await screen.findByRole('heading', { level: 1, name: TITLE });
  await result.queryClient.query(sessionOptions);
  await waitFor(() => expect(result.queryClient.isFetching()).toBe(0));
  return result;
};

/** The row of the title: the accounts below have a "Ngừng dùng" and a "Xóa" of their own. */
const inTitleRow = () => {
  const row = screen.getByRole('heading', { level: 1, name: TITLE }).closest('header');
  if (!row) throw new Error('The title has no row of its own');
  return within(row);
};

/** The question "Ngừng dùng" asks, once what the partner has open is read: nothing by default. */
const findStopQuestion = async (): Promise<HTMLElement> =>
  screen.findByRole('dialog', {
    name: 'Ngừng dùng đối tác NCC0001?',
    description: 'Đối tác sẽ không chọn được trên chứng từ mới',
  });

const getActionNames = (): (string | null)[] =>
  [...inTitleRow().queryAllByRole('link'), ...inTitleRow().queryAllByRole('button')].map(
    (action) => action.textContent,
  );

beforeAll(stubModalDialogs);

beforeEach(() => {
  stubViewportWidth(1440);
});

afterEach(() => {
  server.events.removeAllListeners();
  vi.unstubAllGlobals();
});

describe('"Ngừng dùng" and "Xóa" on the partner page (UC 4.3 step 4, UC 4.8)', () => {
  it('offers each action for its own cell (QT-19)', async () => {
    await openPage();

    expect(getActionNames()).toEqual(['Sửa', 'Đổi mã', 'Đề xuất gộp', 'Ngừng dùng', 'Xóa']);
  });

  it('offers nothing to a user who may only view', async () => {
    await openPage(fin03Cells());

    expect(getActionNames()).toEqual([]);
  });

  it('stops the partner once the user agrees, says so, and shows the way back', async () => {
    keepPartner();
    const user = userEvent.setup();
    await openPage();
    expect(screen.queryByText('Đối tác đang Ngừng dùng')).not.toBeInTheDocument();

    await user.click(inTitleRow().getByRole('button', { name: 'Ngừng dùng' }));
    const question = await findStopQuestion();
    await user.click(within(question).getByRole('button', { name: 'Ngừng dùng' }));

    expect(await screen.findByText('Đã ngừng dùng đối tác NCC0001')).toBeVisible();
    expect(await screen.findByText('Đối tác đang Ngừng dùng')).toBeVisible();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(inTitleRow().getByRole('button', { name: 'Dùng lại' }));

    expect(await screen.findByText('Đã dùng lại đối tác NCC0001')).toBeVisible();
    await waitFor(() => {
      expect(screen.queryByText('Đối tác đang Ngừng dùng')).not.toBeInTheDocument();
    });
  });

  it('says in the question that someone else stopped it first (MSG-CHUNG-04)', async () => {
    const user = userEvent.setup();
    await openPage();
    await user.click(inTitleRow().getByRole('button', { name: 'Ngừng dùng' }));
    const question = await findStopQuestion();
    server.use(
      http.get('*/partners/:id', () =>
        HttpResponse.json({ ...partnerFixture, status: EPartnerStatus.Inactive }),
      ),
      http.patch('*/partners/:id', () =>
        HttpResponse.json({ code: EApiErrorCode.DoneBySomeoneElse }, { status: 409 }),
      ),
    );

    await user.click(within(question).getByRole('button', { name: 'Ngừng dùng' }));

    expect(await within(question).findByRole('alert')).toHaveTextContent(
      'Việc này vừa được người khác làm. Hãy tải lại trang',
    );
    // Behind the question the page shows what the partner is now.
    expect(await screen.findByText('Đối tác đang Ngừng dùng')).toBeInTheDocument();
    // The same press could only be refused again.
    expect(within(question).getByRole('button', { name: 'Ngừng dùng' })).toBeDisabled();
    expect(within(question).getByRole('button', { name: 'Không' })).toBeEnabled();
  });

  it('drops why "Dùng lại" failed once "Ngừng dùng" is pressed', async () => {
    let partner: IPartner = { ...partnerFixture, status: EPartnerStatus.Inactive };
    server.use(
      http.get('*/partners/:id', () => HttpResponse.json(partner)),
      http.patch('*/partners/:id', () => {
        // Someone else pressed first.
        partner = partnerFixture;
        return HttpResponse.json({ code: EApiErrorCode.DoneBySomeoneElse }, { status: 409 });
      }),
    );
    const user = userEvent.setup();
    await openPage();
    await user.click(inTitleRow().getByRole('button', { name: 'Dùng lại' }));
    const failure = 'Việc này vừa được người khác làm. Hãy tải lại trang';
    expect(await screen.findByText(failure)).toBeVisible();

    await user.click(await inTitleRow().findByRole('button', { name: 'Ngừng dùng' }));

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.queryByText(failure)).not.toBeInTheDocument();
  });

  it('tells a user without the Delete cell to ask an accountant (UC 4.3)', async () => {
    server.use(
      http.get('*/partners/:id', () =>
        HttpResponse.json({ ...partnerFixture, status: EPartnerStatus.Inactive }),
      ),
    );
    await openPage(fin03Cells(EPermissionAction.Update));

    expect(
      screen.getByText(
        'Không chọn được trên chứng từ mới. Chứng từ đã có giữ nguyên. ' +
          'Hãy nhờ kế toán dùng lại đối tác này',
      ),
    ).toBeVisible();
    expect(inTitleRow().queryByRole('button', { name: 'Dùng lại' })).not.toBeInTheDocument();
  });

  it('deletes the partner once the user agrees, and says so on the list', async () => {
    server.use(http.delete('*/partners/:id', () => new HttpResponse(null, { status: 204 })));
    const user = userEvent.setup();
    await openPage();

    await user.click(inTitleRow().getByRole('button', { name: 'Xóa' }));
    const question = screen.getByRole('dialog', { name: 'Xóa đối tác NCC0001?' });
    await user.click(within(question).getByRole('button', { name: 'Xóa' }));

    expect(await screen.findByText('the list')).toBeVisible();
    expect(screen.getByText('Đã xóa đối tác NCC0001')).toBeVisible();
  });

  it('says in the question who deleted the partner first (MSG-CHUNG-10)', async () => {
    const named = [EAuditObjectType.Partner, partnerFixture.code, ''];
    const who = ['Trần Thị Bình', ECompanyRole.Accountant, '2027-01-12T03:05:00.000Z'];
    server.use(
      http.delete('*/partners/:id', () =>
        HttpResponse.json(
          { code: EApiErrorCode.RecordRemoved, mentions: [...named, ...who] },
          { status: 409 },
        ),
      ),
    );
    const user = userEvent.setup();
    await openPage();
    await user.click(inTitleRow().getByRole('button', { name: 'Xóa' }));
    const question = screen.getByRole('dialog', { name: 'Xóa đối tác NCC0001?' });

    await user.click(within(question).getByRole('button', { name: 'Xóa' }));

    expect(await within(question).findByRole('alert')).toHaveTextContent(
      'Đối tác NCC0001 đã được Trần Thị Bình, Kế toán, xóa lúc 10:05 12/01/2027. Hãy tải lại trang',
    );
    expect(within(question).getByRole('button', { name: 'Xóa' })).toBeDisabled();
    expect(within(question).getByRole('button', { name: 'Không' })).toBeEnabled();
  });

  it('says under the title why a partner in use stays (UC 4.8 3a)', async () => {
    server.use(
      http.delete('*/partners/:id', () =>
        HttpResponse.json(
          { code: EApiErrorCode.PartnerHasEntries, mentions: ['6'] },
          { status: 409 },
        ),
      ),
    );
    const user = userEvent.setup();
    await openPage();

    await user.click(inTitleRow().getByRole('button', { name: 'Xóa' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa' }));

    expect(await screen.findByText('Đối tác đã được dùng nên không xóa được')).toBeVisible();
    expect(screen.getByText('Hãy ngừng dùng đối tác này')).toBeVisible();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('the addresses of "Ngừng dùng" and "Xóa" (UC 4.8)', () => {
  const STOP = `${PARTNER}/deactivate`;
  const DELETE = `${PARTNER}/delete`;

  it.each([
    [STOP, 'Ngừng dùng đối tác NCC0001?'],
    [DELETE, 'Xóa đối tác NCC0001?'],
  ])('%s asks by itself, and "Không" leads to the page of the partner', async (route, question) => {
    const writes: string[] = [];
    server.events.on('request:start', ({ request }) => {
      if (request.method !== 'GET') writes.push(request.method);
    });
    const { router } = await openPage(FULL_CELLS, { route });

    const dialog = await screen.findByRole('dialog', { name: question });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Không' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(PARTNER));
    // Back does not ask again.
    expect(router.state.historyAction).toBe('REPLACE');
    expect(await screen.findByRole('heading', { level: 1, name: TITLE })).toBeVisible();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(writes).toEqual([]);
  });

  it('stops the partner, says so, and shows its page', async () => {
    keepPartner();
    const { router } = await openPage(FULL_CELLS, { route: STOP });

    const question = await findStopQuestion();
    await userEvent.click(within(question).getByRole('button', { name: 'Ngừng dùng' }));

    expect(await screen.findByText('Đã ngừng dùng đối tác NCC0001')).toBeVisible();
    await waitFor(() => expect(router.state.location.pathname).toBe(PARTNER));
    expect(await screen.findByText('Đối tác đang Ngừng dùng')).toBeVisible();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps the question open on a failure, at its address', async () => {
    server.use(http.patch('*/partners/:id', () => HttpResponse.json({}, { status: 500 })));
    const { router } = await openPage(FULL_CELLS, { route: STOP });
    const question = await findStopQuestion();

    await userEvent.click(within(question).getByRole('button', { name: 'Ngừng dùng' }));

    expect(await within(question).findByRole('alert')).toBeVisible();
    expect(router.state.location.pathname).toBe(STOP);
  });

  it('leads nowhere once the page was left before the answer', async () => {
    const isAnswered = Promise.withResolvers<undefined>();
    server.use(
      http.patch('*/partners/:id', async () => {
        await isAnswered.promise;
        return HttpResponse.json({ ...partnerFixture, status: EPartnerStatus.Inactive });
      }),
    );
    const { router } = await openPage(FULL_CELLS, { route: STOP });
    const question = await findStopQuestion();
    await userEvent.click(within(question).getByRole('button', { name: 'Ngừng dùng' }));
    await act(async () => router.navigate('/catalogs/partners'));

    isAnswered.resolve(undefined);

    expect(await screen.findByText('Đã ngừng dùng đối tác NCC0001')).toBeVisible();
    expect(router.state.location.pathname).toBe('/catalogs/partners');
  });

  it('deletes the partner, and leaves for the list', async () => {
    server.use(http.delete('*/partners/:id', () => new HttpResponse(null, { status: 204 })));
    const { router } = await openPage(FULL_CELLS, { route: DELETE });

    const question = screen.getByRole('dialog', { name: 'Xóa đối tác NCC0001?' });
    await userEvent.click(within(question).getByRole('button', { name: 'Xóa' }));

    expect(await screen.findByText('the list')).toBeVisible();
    expect(screen.getByText('Đã xóa đối tác NCC0001')).toBeVisible();
    expect(router.state.historyAction).toBe('REPLACE');
  });

  it('stays, to say why a partner in use is not deleted (3a)', async () => {
    server.use(
      http.delete('*/partners/:id', () =>
        HttpResponse.json({ code: EApiErrorCode.PartnerHasEntries }, { status: 409 }),
      ),
    );
    await openPage(FULL_CELLS, { route: DELETE });

    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa' }));

    expect(await screen.findByText('Đối tác đã được dùng nên không xóa được')).toBeVisible();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(getActionNames()).toEqual(['Sửa', 'Đổi mã', 'Đề xuất gộp', 'Ngừng dùng', 'Xóa']);
  });

  it('asks nothing of a partner that is not in use already', async () => {
    server.use(
      http.get('*/partners/:id', () =>
        HttpResponse.json({ ...partnerFixture, status: EPartnerStatus.Inactive }),
      ),
    );
    await openPage(FULL_CELLS, { route: STOP });

    expect(await screen.findByText('Đối tác đang Ngừng dùng')).toBeVisible();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it.each([STOP, DELETE])('asks nothing at %s while the company is inactive', async (route) => {
    const activeCompany = { ...hoanLongFixture, isActive: false };
    await openPage(FULL_CELLS, { route, activeCompany });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(getActionNames()).toEqual([]);
  });

  it('asks the question of the address it is moved on to', async () => {
    const { router } = await openPage(FULL_CELLS, { route: STOP });
    await findStopQuestion();

    await act(async () => router.navigate(DELETE));

    expect(await screen.findByRole('dialog', { name: 'Xóa đối tác NCC0001?' })).toBeVisible();
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
  });
});

describe('The page of a partner, moved on to another one read before', () => {
  it('closes what was asked about the first', async () => {
    const other: IPartner = { ...partnerFixture, id: 'pt-2', code: 'NCC0002', name: 'Minh An' };
    server.use(http.get('*/partners/pt-2', () => HttpResponse.json(other)));
    const { router } = await openPage();
    await act(async () => router.navigate('/catalogs/partners/pt-2'));
    await screen.findByRole('heading', { level: 1, name: 'NCC0002 Minh An' });
    await act(async () => router.navigate('/catalogs/partners/pt-1'));
    await screen.findByRole('heading', { level: 1, name: TITLE });
    await userEvent.click(inTitleRow().getByRole('button', { name: 'Ngừng dùng' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await act(async () => router.navigate('/catalogs/partners/pt-2'));

    // Read before, so it shows at once: nothing of the first partner may stay.
    await screen.findByRole('heading', { level: 1, name: 'NCC0002 Minh An' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('The settings per company on the partner page (UC 4.7)', () => {
  it('lists a row per company, after the bank accounts', async () => {
    await openPage();

    const accounts = screen.getByRole('region', { name: 'Tài khoản ngân hàng' });
    const settings = screen.getByRole('region', { name: 'Thiết lập theo pháp nhân' });
    expect(accounts.compareDocumentPosition(settings)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(within(settings).getByText('Hoàn Long · mặc định')).toBeVisible();
  });
});
