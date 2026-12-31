import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  ENoticeResendResult,
  EPermissionAction,
} from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { I18nProvider } from '@/i18n';
import {
  composeNoticePage,
  failedNoticeFixture,
  findToast,
  mindraFixture,
  noticeDetailFixture,
  noticeFiltersFixture,
  noticePageFixture,
  resendBatchFixture,
  sentNoticeFixture,
  server,
  sessionUserFixture,
  stubModalDialogs,
  stubViewportWidth,
  unknownNoticeFixture,
} from '@/test-utils';

import { routes } from '../router';

import type { INoticeResendOutcome } from '@finny/shared';

const VIEW = composePermissionCode(EAuditModule.Fin04, EPermissionAction.View);
const FORBIDDEN = 'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên';
const NOTICES = '*/api/backend/notices';
const SENT: INoticeResendOutcome = {
  result: ENoticeResendResult.Sent,
  reason: null,
  isPaused: false,
};

/** The queries `GET /notices` was asked with, oldest first. */
const listQueries: URLSearchParams[] = [];

/** The whole app at `route`, on a desktop, for a user holding `permissions`. */
const renderApp = (
  route: string,
  { permissions = [VIEW], items = noticePageFixture.items, filters = noticeFiltersFixture } = {},
) => {
  stubViewportWidth(1440);
  // The URL state of the lists is read from the address of the window, not of the memory router.
  window.history.replaceState(null, '', route);
  listQueries.length = 0;
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...sessionUserFixture, activeCompany: mindraFixture, permissions }),
    ),
    http.get('*/api/backend/auth/companies', () => HttpResponse.json([mindraFixture])),
    http.get(NOTICES, ({ request }) => {
      listQueries.push(new URL(request.url).searchParams);
      return HttpResponse.json(composeNoticePage(items));
    }),
    http.get(`${NOTICES}/filters`, () => HttpResponse.json(filters)),
    http.get(`${NOTICES}/:id`, () => HttpResponse.json(noticeDetailFixture)),
  );
  const router = createMemoryRouter(routes, { initialEntries: [route] });
  render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
        })
      }
    >
      <I18nProvider locale="vi">
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  );
  return router;
};

const lastQuery = (): URLSearchParams => {
  const query = listQueries.at(-1);
  if (!query) throw new Error('The list was not asked for');
  return query;
};

const findRow = async (recipient: string): Promise<HTMLElement> => {
  const cell = await screen.findByRole('cell', { name: recipient });
  const row = cell.closest('tr');
  if (!row) throw new Error(`No row of ${recipient}`);
  return row;
};

describe('sent notices page (FIN-04 UC-02)', () => {
  beforeAll(stubModalDialogs);
  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState(null, '', '/');
  });

  it('lists the notices with the group before the title, and marks "Quản trị" in the menu', async () => {
    renderApp('/system/notices');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Thông báo đã gửi' }),
    ).toBeInTheDocument();
    const row = await findRow('Kế toán trưởng');
    expect(within(row).getByText('13/01/2027 09:30')).toBeInTheDocument();
    expect(
      within(row).getByText('Việc cần xử lý · Finny: nhớ đổi mã bên MISA'),
    ).toBeInTheDocument();
    expect(within(row).getByText('Gửi lỗi')).toBeInTheDocument();
    expect(
      within(row).getByText('Không tìm thấy tài khoản Lark của người nhận'),
    ).toBeInTheDocument();
    expect(screen.getByText('Mới nhất ở trên')).toBeInTheDocument();
    expect(lastQuery().get('limit')).toBe('50');
    expect(screen.queryByRole('button', { name: /^(Xuất|In)( |$)/ })).not.toBeInTheDocument();
  });

  it('offers "Gửi lại" and a checkbox only on a failed row the viewer may send again', async () => {
    renderApp('/system/notices');

    const failed = await findRow('Kế toán trưởng');
    expect(within(failed).getByRole('button', { name: /^Gửi lại/ })).toBeEnabled();
    expect(within(failed).getByRole('checkbox')).toBeInTheDocument();
    const sent = await findRow('Trưởng bộ phận kinh doanh');
    expect(within(sent).queryByRole('button', { name: /^Gửi lại/ })).not.toBeInTheDocument();
    expect(within(sent).queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gửi lại các dòng đã chọn' })).toBeDisabled();
  });

  it('has no mark, no "Gửi lại" and no button for many rows for who may only look', async () => {
    renderApp('/system/notices', {
      items: noticePageFixture.items.map((notice) => ({ ...notice, canResend: false })),
      filters: { ...noticeFiltersFixture, canResend: false },
    });

    await findRow('Kế toán trưởng');
    await waitFor(() => expect(screen.getAllByRole('columnheader')).toHaveLength(8));
    expect(screen.queryByRole('button', { name: /^Gửi lại/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('changes how many rows a page has, from its first page on', async () => {
    renderApp('/system/notices?page=2');
    await findRow('Kế toán trưởng');

    await userEvent.click(screen.getByRole('button', { name: 'Số dòng mỗi trang: 50' }));
    await userEvent.click(screen.getByRole('menuitemradio', { name: '20' }));

    await waitFor(() => expect(lastQuery().get('limit')).toBe('20'));
    expect(lastQuery().get('page')).toBe('1');
  });

  it('shows no data to a user without View of FIN-04 (E3)', async () => {
    renderApp('/system/notices', { permissions: [] });

    expect(await screen.findByText(FORBIDDEN)).toBeInTheDocument();
    expect(listQueries).toHaveLength(0);
  });

  it('tells an empty list from a search without a match (E1)', async () => {
    renderApp('/system/notices', { items: [] });
    expect(await screen.findByText('Chưa có dữ liệu')).toBeInTheDocument();
  });

  it('says nothing matches when a filter keeps no row (E1)', async () => {
    renderApp('/system/notices?status=SENT', { items: [] });
    expect(await screen.findByText('Không tìm thấy kết quả phù hợp')).toBeInTheDocument();
    expect(lastQuery().get('status')).toBe('SENT');
  });

  it('filters by status and lets go of every filter with "Xóa bộ lọc"', async () => {
    renderApp('/system/notices');
    await findRow('Kế toán trưởng');

    await userEvent.click(screen.getByRole('combobox', { name: 'Trạng thái gửi' }));
    await userEvent.click(screen.getByRole('option', { name: 'Trạng thái gửi: Gửi lỗi' }));
    await waitFor(() => expect(lastQuery().get('status')).toBe('FAILED'));

    await userEvent.click(screen.getByRole('button', { name: 'Xóa bộ lọc' }));
    await waitFor(() => expect(lastQuery().get('status')).toBeNull());
    expect(screen.queryByRole('button', { name: 'Xóa bộ lọc' })).not.toBeInTheDocument();
  });

  it('offers "Dùng chung" after the companies the server names', async () => {
    renderApp('/system/notices');
    await findRow('Kế toán trưởng');

    await userEvent.click(screen.getByRole('combobox', { name: 'Pháp nhân' }));
    const options = screen.getAllByRole('option').map((option) => option.textContent);
    expect(options).toEqual(['Pháp nhân', 'Pháp nhân: Hoàn Long', 'Pháp nhân: Dùng chung']);
  });

  it('does not filter by a range whose first day is after its last, and says so', async () => {
    renderApp('/system/notices?from=2027-01-15&to=2027-01-13');

    expect(
      await screen.findByText('Ngày bắt đầu phải trước hoặc bằng ngày kết thúc. Hãy chọn lại'),
    ).toBeInTheDocument();
    await findRow('Kế toán trưởng');
    expect(lastQuery().get('from')).toBeNull();
    expect(lastQuery().get('to')).toBeNull();
  });

  it('sorts ascending on a first press of a header, descending on the second', async () => {
    renderApp('/system/notices');
    await findRow('Kế toán trưởng');

    await userEvent.click(screen.getByRole('button', { name: 'Nhóm thông báo, tiêu đề' }));
    await waitFor(() => expect(lastQuery().get('sort')).toBe('group'));
    expect(lastQuery().get('order')).toBe('asc');
    expect(screen.queryByText('Mới nhất ở trên')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Nhóm thông báo, tiêu đề' }));
    await waitFor(() => expect(lastQuery().get('order')).toBe('desc'));
  });

  it('shows the details of a row under the list, with "Việc cần làm" for a failed notice', async () => {
    renderApp('/system/notices');
    const row = await findRow('Kế toán trưởng');

    await userEvent.click(within(row).getByRole('button', { name: /^Xem chi tiết/ }));

    const detail = (
      await screen.findByRole('heading', { level: 2, name: 'Chi tiết thông báo' })
    ).closest('div[class]')?.parentElement;
    expect(detail).toBeTruthy();
    expect(await screen.findByText('SK-20270113-0001')).toBeInTheDocument();
    expect(screen.getByText('Đối tác DT00200')).toBeInTheDocument();
    expect(screen.getByText('Việc cần làm')).toBeInTheDocument();
    expect(
      screen.getByText(/^Nhờ người nhận vào menu tài khoản › Liên kết tài khoản Lark\./),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Mở trong Finny' })).toHaveAttribute(
      'href',
      `/lark/open/${failedNoticeFixture.id}`,
    );
  });

  it('asks before sending again, then tells a sent notice in the corner', async () => {
    let resent = 0;
    server.use(
      http.post(`${NOTICES}/:id/resend`, () => {
        resent += 1;
        return HttpResponse.json(SENT);
      }),
    );
    renderApp('/system/notices');
    const row = await findRow('Kế toán trưởng');

    await userEvent.click(within(row).getByRole('button', { name: /^Gửi lại/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Gửi lại thông báo này?' });
    expect(resent).toBe(0);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Gửi lại' }));

    await findToast('Đã gửi lại thông báo');
    expect(resent).toBe(1);
  });

  it('sends nothing when the question is answered "Không"', async () => {
    let resent = 0;
    server.use(
      http.post(`${NOTICES}/:id/resend`, () => {
        resent += 1;
        return HttpResponse.json(SENT);
      }),
    );
    renderApp('/system/notices');
    const row = await findRow('Kế toán trưởng');

    await userEvent.click(within(row).getByRole('button', { name: /^Gửi lại/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Gửi lại thông báo này?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Không' }));

    await waitFor(() => expect(dialog).not.toBeVisible());
    expect(resent).toBe(0);
  });

  it('adds the role given up and the doubt about arrival to the question (A9, A10)', async () => {
    renderApp('/system/notices');
    const row = await findRow('Tổng giám đốc Hoàn Long');

    await userEvent.click(within(row).getByRole('button', { name: /^Gửi lại/ }));

    const dialog = await screen.findByRole('dialog', { name: 'Gửi lại thông báo này?' });
    expect(
      within(dialog).getByText(
        'Người nhận không còn giữ vai trò Tổng giám đốc. Người nhận có thể đã nhận tin này. Hãy hỏi người nhận trước khi gửi lại',
      ),
    ).toBeInTheDocument();
  });

  it('tells a notice that failed again on two lines, with "Đóng" (E2)', async () => {
    server.use(
      http.post(`${NOTICES}/:id/resend`, () =>
        HttpResponse.json({
          result: ENoticeResendResult.Failed,
          reason: failedNoticeFixture.reason,
          isPaused: false,
        }),
      ),
    );
    renderApp('/system/notices');
    const row = await findRow('Kế toán trưởng');

    await userEvent.click(within(row).getByRole('button', { name: /^Gửi lại/ }));
    await userEvent.click(
      within(await screen.findByRole('dialog', { name: 'Gửi lại thông báo này?' })).getByRole(
        'button',
        { name: 'Gửi lại' },
      ),
    );

    const result = await screen.findByRole('alertdialog', {
      name: 'Gửi lại không thành công: Không tìm thấy tài khoản Lark của người nhận',
    });
    expect(within(result).getByText('Hãy xử lý nguyên nhân rồi gửi lại')).toBeInTheDocument();
    await userEvent.click(within(result).getByRole('button', { name: 'Đóng' }));
    await waitFor(() => expect(result).not.toBeVisible());
  });

  it('tells a press someone else was faster at (A6)', async () => {
    server.use(
      http.post(`${NOTICES}/:id/resend`, () =>
        HttpResponse.json(
          { code: EApiErrorCode.NoticeAlreadyHandled, message: 'taken' },
          { status: 409 },
        ),
      ),
    );
    renderApp('/system/notices');
    const row = await findRow('Kế toán trưởng');

    await userEvent.click(within(row).getByRole('button', { name: /^Gửi lại/ }));
    await userEvent.click(
      within(await screen.findByRole('dialog', { name: 'Gửi lại thông báo này?' })).getByRole(
        'button',
        { name: 'Gửi lại' },
      ),
    );

    const result = await screen.findByRole('alertdialog', {
      name: 'Việc này vừa được người khác làm',
    });
    expect(within(result).getByText('Hãy tải lại trang')).toBeInTheDocument();
  });

  it('sends the marked rows as one batch and tells the result (A2)', async () => {
    const sentIds: string[][] = [];
    server.use(
      http.post(`${NOTICES}/resend-batches`, async ({ request }) => {
        const body = (await request.json()) as { noticeIds: string[] };
        sentIds.push(body.noticeIds);
        return HttpResponse.json(resendBatchFixture);
      }),
    );
    renderApp('/system/notices');
    await findRow('Kế toán trưởng');

    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Chọn tất cả dòng Gửi lỗi trên trang' }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Gửi lại các dòng đã chọn' }));
    const dialog = await screen.findByRole('dialog', { name: 'Gửi lại 2 thông báo?' });
    expect(
      within(dialog).getByText(
        'Người nhận của 1 thông báo không còn giữ vai trò đã gửi. Người nhận có thể đã nhận 1 thông báo trong số này. Hãy hỏi người nhận trước khi gửi lại',
      ),
    ).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Gửi lại' }));

    await findToast('Đã gửi lại 1 thông báo, 1 thông báo vẫn lỗi');
    expect(sentIds).toEqual([[failedNoticeFixture.id, unknownNoticeFixture.id]]);
    expect(screen.getByRole('button', { name: 'Gửi lại các dòng đã chọn' })).toBeDisabled();
  });

  it('dims the checkbox and "Gửi lại" of a row that is being sent (A2)', async () => {
    renderApp('/system/notices', {
      items: [{ ...failedNoticeFixture, isBeingSent: true }, sentNoticeFixture],
    });

    const row = await findRow('Kế toán trưởng');
    expect(within(row).getByRole('button', { name: /^Gửi lại/ })).toBeDisabled();
    expect(within(row).getByRole('checkbox')).toBeDisabled();
  });

  it('shows the fixed warning the server names, the time before the day', async () => {
    renderApp('/system/notices', {
      filters: {
        ...noticeFiltersFixture,
        warning: { count: 4, since: '2027-06-10T02:00:00.000Z' },
      },
    });

    expect(
      await screen.findByText('Có 4 thông báo không gửi được qua Lark từ 09:00 10/06/2027'),
    ).toBeInTheDocument();
    expect(screen.getByText('Hãy xử lý nguyên nhân rồi gửi lại')).toBeInTheDocument();
  });
});

describe('the pause warning on the home page (FIN-04 "Tạm dừng gửi khi Lark lỗi chung")', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState(null, '', '/');
  });

  it('tells an administrator since when and why sending is paused, and what to do', async () => {
    renderApp('/');
    // After the handlers of the page: `/notices/:id` there would take this address for an id.
    server.use(
      http.get(`${NOTICES}/pause-warning`, () =>
        HttpResponse.json({
          since: '2027-03-15T02:10:00.000Z',
          reason: 'LARK_SILENT',
          waitingCount: 300,
        }),
      ),
    );

    expect(
      await screen.findByText(
        'Finny không gửi được tin qua Lark từ 09:10 15/03/2027 vì Lark không phản hồi, 300 thông báo đang chờ.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Hãy kiểm tra Lark; tin sẽ tự gửi khi Lark hoạt động lại'),
    ).toBeInTheDocument();
  });

  it('shows nothing while the server names no pause', async () => {
    renderApp('/');

    expect(await screen.findByRole('heading', { level: 1, name: 'Finny' })).toBeInTheDocument();
    expect(screen.queryByText(/^Finny không gửi được tin qua Lark/)).not.toBeInTheDocument();
  });
});
