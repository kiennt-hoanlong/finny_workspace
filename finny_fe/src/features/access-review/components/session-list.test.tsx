import { ESessionDevice, ESessionState } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { formatVnDateTime, formatVnTime } from '@/lib';
import { renderWithProviders, server, stubModalDialogs } from '@/test-utils';

import { SessionList } from './session-list';
import { SessionToolbar } from './session-toolbar';

import type { IReviewSession } from '@finny/shared';

const otherSession: IReviewSession = {
  id: 's-qc',
  userId: 'u-qc',
  userName: 'Phạm Thị Lan',
  device: ESessionDevice.Phone,
  browser: 'Chrome',
  ip: '27.72.55.14',
  workingCompanyName: 'Mindra',
  startedAt: '2027-01-11T15:15:00.000Z',
  lastActivityAt: '2027-01-12T01:48:00.000Z',
  endsBy: '2027-01-12T02:18:00.000Z',
  state: ESessionState.Open,
  isCurrent: false,
  canEnd: true,
};

const ownSession: IReviewSession = {
  ...otherSession,
  id: 's-me',
  userId: 'u-me',
  userName: 'Trung Anh',
  device: ESessionDevice.Computer,
  browser: null,
  workingCompanyName: null,
  isCurrent: true,
};

const envelope = (rows: IReviewSession[]) => ({
  success: true,
  data: rows,
  meta: { page: 1, limit: 50, total: rows.length, totalPages: rows.length > 0 ? 1 : 0 },
});

const renderSessions = (rows: IReviewSession[] = [otherSession, ownSession], searchParams = '') => {
  const requests: URLSearchParams[] = [];
  const ended: string[] = [];
  let logouts = 0;
  server.use(
    http.get('*/api/backend/access-review/sessions/filters', () =>
      HttpResponse.json({ success: true, data: { users: [] } }),
    ),
    http.get('*/api/backend/access-review/sessions', ({ request }) => {
      requests.push(new URL(request.url).searchParams);
      return HttpResponse.json(envelope(rows));
    }),
    http.post('*/api/backend/access-review/sessions/:id/end', ({ params }) => {
      ended.push(String(params.id));
      return new HttpResponse(null, { status: 204 });
    }),
    http.post('*/api/auth/logout', () => {
      logouts += 1;
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const view = renderWithProviders(
    <>
      <SessionToolbar />
      <SessionList loading={<p>loading</p>} renderError={() => <p>error</p>} />
    </>,
    { locale: 'vi', searchParams, hasUrlMemory: true },
  );
  return { requests, ended, getLogouts: () => logouts, router: view.router };
};

const findRow = async (name: string): Promise<HTMLElement> =>
  (await within(await screen.findByRole('table')).findByText(name)).closest('tr') as HTMLElement;

describe('SessionList', () => {
  beforeAll(() => {
    stubModalDialogs();
  });

  it('shows the columns of Bảng 3.8, open sessions first, 50 a page (H26)', async () => {
    const { requests } = renderSessions();

    const table = await screen.findByRole('table');
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual([
      'Người dùng',
      'Thiết bị',
      'Địa chỉ IP',
      'Pháp nhân',
      'Bắt đầu',
      'Thao tác gần nhất',
      'Hết hạn chậm nhất',
      'Trạng thái',
      '',
    ]);
    expect(within(table).getByRole('columnheader', { name: 'Thao tác' })).toBeInTheDocument();
    const row = within(await findRow('Phạm Thị Lan'));
    expect(row.getByText('Chrome · Điện thoại')).toBeInTheDocument();
    expect(row.getByText('27.72.55.14')).toBeInTheDocument();
    expect(row.getByText('Mindra')).toBeInTheDocument();
    expect(row.getByText(formatVnDateTime(new Date(otherSession.startedAt)))).toBeInTheDocument();
    expect(row.getByText(formatVnTime(new Date(otherSession.lastActivityAt)))).toBeInTheDocument();
    expect(row.getByText(formatVnTime(new Date(otherSession.endsBy)))).toBeInTheDocument();
    expect(row.getByText('Đang mở')).toBeInTheDocument();
    expect(requests[0]?.get('state')).toBe(ESessionState.Open);
    expect(requests[0]?.get('limit')).toBe('50');
  });

  it('says "Chưa chọn" without a working company and marks the session in use', async () => {
    renderSessions();

    const row = within(await findRow('Trung Anh (bạn)'));
    expect(row.getByText('Chưa chọn')).toBeInTheDocument();
    expect(row.getByText('Máy tính')).toBeInTheDocument();
  });

  it('lists every state once the filter is cleared', async () => {
    const { requests } = renderSessions();
    await screen.findByRole('table');

    await userEvent.click(screen.getByRole('combobox', { name: 'Trạng thái' }));
    await userEvent.click(screen.getByRole('option', { name: 'Trạng thái: Tất cả' }));

    await waitFor(() => expect(requests.at(-1)?.has('state')).toBe(false));
  });

  it.each([
    ['expired (K1a)', { state: ESessionState.Expired, canEnd: false }],
    ['ended (K1a)', { state: ESessionState.Ended, canEnd: false }],
    ['of someone else to a viewer with View only (K1b)', { canEnd: false }],
  ])('has no "Kết thúc" for a session %s (E25, E23)', async (_case, change) => {
    renderSessions([{ ...otherSession, ...change }]);

    const row = within(await findRow('Phạm Thị Lan'));
    expect(row.queryByRole('button', { name: /Kết thúc/ })).not.toBeInTheDocument();
  });

  it('ends a session of someone else and says so with the sentence of Bảng 3.6 (H28)', async () => {
    const { ended, requests } = renderSessions();
    const row = within(await findRow('Phạm Thị Lan'));

    await userEvent.click(row.getByRole('button', { name: 'Kết thúc phiên của Phạm Thị Lan' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Kết thúc phiên này' }));

    expect(await screen.findByText('Đã kết thúc 1 phiên đăng nhập')).toBeInTheDocument();
    expect(
      screen.getByText(/^Phiên của Phạm Thị Lan trên Chrome · Điện thoại đã kết thúc lúc/),
    ).toBeInTheDocument();
    expect(ended).toEqual([otherSession.id]);
    await waitFor(() => expect(requests).toHaveLength(2));
  });

  it('says the session had already ended when the backend no longer finds it', async () => {
    renderSessions();
    server.use(
      http.post('*/api/backend/access-review/sessions/:id/end', () =>
        HttpResponse.json({ code: 'SESSION_NOT_FOUND', message: 'gone' }, { status: 404 }),
      ),
    );
    const row = within(await findRow('Phạm Thị Lan'));

    await userEvent.click(row.getByRole('button', { name: 'Kết thúc phiên của Phạm Thị Lan' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Kết thúc phiên này' }));

    expect(await screen.findByText('Phiên này đã kết thúc từ trước')).toBeInTheDocument();
  });

  it('asks K1c before ending the session in use, then logs out (E26)', async () => {
    const { ended, getLogouts, router } = renderSessions();
    const row = within(await findRow('Trung Anh (bạn)'));

    await userEvent.click(row.getByRole('button', { name: 'Kết thúc phiên của Trung Anh' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Kết thúc phiên này' }));

    const dialog = await screen.findByRole('dialog', { name: 'Kết thúc phiên đang dùng' });
    expect(within(dialog).getByText('Bạn sẽ bị đăng xuất. Tiếp tục?')).toBeInTheDocument();
    expect(ended).toEqual([]);

    await userEvent.click(within(dialog).getByRole('button', { name: 'Kết thúc phiên' }));

    await waitFor(() => expect(getLogouts()).toBe(1));
    expect(ended).toEqual([ownSession.id]);
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
  });

  it('keeps the session in use when K1c is cancelled', async () => {
    const { ended } = renderSessions();
    const row = within(await findRow('Trung Anh (bạn)'));

    await userEvent.click(row.getByRole('button', { name: 'Kết thúc phiên của Trung Anh' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Kết thúc phiên này' }));
    const dialog = await screen.findByRole('dialog', { name: 'Kết thúc phiên đang dùng' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Không' }));

    await waitFor(() => expect(dialog).not.toHaveAttribute('open'));
    expect(ended).toEqual([]);
  });

  it('says there is no open session when the list is empty', async () => {
    renderSessions([]);

    expect(await screen.findByText('Không có phiên nào đang mở')).toBeInTheDocument();
  });
});
