import { ECompanyRole, EUserAccountStatus } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { formatVnDateTime } from '@/lib';
import {
  mindraFixture,
  renderWithProviders,
  server,
  sessionUserFixture,
  userListItemFixture,
  userPageFixture,
} from '@/test-utils';

import { UserList } from './user-list';
import { UserListToolbar } from './user-list-toolbar';

import type { IUserListItem } from '@finny/shared';

import type { IPaginatedResponse } from '@/lib';

const EMPTY_LINE = 'Không tìm thấy kết quả phù hợp';
const NO_USERS = { items: [], meta: { page: 1, limit: 50, total: 0, totalPages: 0 } };

/** The toolbar writes the URL; the list shows what it asks the API for. */
const renderList = (
  searchParams = '',
  page: IPaginatedResponse<IUserListItem> = userPageFixture,
) => {
  const requests: URLSearchParams[] = [];
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...sessionUserFixture, activeCompany: mindraFixture }),
    ),
    http.get('*/api/backend/users', ({ request }) => {
      requests.push(new URL(request.url).searchParams);
      return HttpResponse.json(page);
    }),
  );
  renderWithProviders(
    <>
      <UserListToolbar />
      <UserList
        loading={<p>loading users</p>}
        renderError={({ onRetry, requestId }) => (
          <button onClick={onRetry} type="button">
            retry {requestId}
          </button>
        )}
      />
    </>,
    { locale: 'vi', searchParams, hasUrlMemory: true },
  );
  return requests;
};

/** The name of a user in the table; a phone shows the same users as a list of cards. */
const findNameLink = async (name = userListItemFixture.name): Promise<HTMLElement> =>
  within(await screen.findByRole('table')).getByRole('link', { name });

const chooseOption = async (field: string, option: string): Promise<void> => {
  await userEvent.click(screen.getByRole('combobox', { name: field }));
  await userEvent.click(screen.getByRole('option', { name: option }));
};

describe('UserList', () => {
  it('keeps the search to its limit and says so when a paste is cut (NFR 8, v2.39)', async () => {
    renderList();
    const box = screen.getByRole('searchbox');
    await userEvent.click(box);
    await userEvent.paste('q'.repeat(255));

    expect(box).toHaveValue('q'.repeat(254));
    expect(
      await screen.findByText('Ô tìm tối đa 254 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại'),
    ).toBeInTheDocument();
  });

  it('shows the columns of Bảng 3.8, 50 rows to a page (H01)', async () => {
    const requests = renderList();

    const name = await findNameLink();
    expect(name).toHaveAttribute('href', `/system/users/${userListItemFixture.id}`);
    await waitFor(() => expect(screen.getAllByRole('columnheader')[2]).toHaveTextContent('Mindra'));
    expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
      'Họ và tên',
      'Email',
      'Phòng ban tại Mindra',
      'Vai trò tại Mindra',
      'Lần đăng nhập gần nhất',
      'Trạng thái',
    ]);
    const cells = within(name.closest('tr') as HTMLElement);
    expect(cells.getByText('qc@mindra.vn')).toBeInTheDocument();
    expect(cells.getByText('Bộ phận QC')).toBeInTheDocument();
    expect(cells.getByText('Quản lý, Người lập phiếu')).toBeInTheDocument();
    expect(
      cells.getByText(formatVnDateTime(new Date('2027-01-12T01:02:00.000Z'))),
    ).toBeInTheDocument();
    expect(cells.getByText('Đang hoạt động')).toBeInTheDocument();
    expect(requests[0]?.get('limit')).toBe('50');
    expect(requests[0]?.get('page')).toBe('1');
    expect(screen.getByText('Tổng số: 2')).toBeInTheDocument();
    expect(screen.getByText('1 – 2')).toBeInTheDocument();
  });

  it('sorts by name up, then down, from page 1 with the filters kept (H66, TASK-1569)', async () => {
    const requests = renderList('?q=an&page=2&status=ACTIVE');
    await findNameLink();
    const header = screen.getByRole('columnheader', { name: 'Họ và tên' });
    const press = async (): Promise<void> =>
      userEvent.click(within(header).getByRole('button', { name: 'Họ và tên' }));
    expect(header).not.toHaveAttribute('aria-sort');
    expect(requests.at(-1)?.has('sortDirection')).toBe(false);

    await press();
    expect(header).toHaveAttribute('aria-sort', 'ascending');
    await waitFor(() => expect(requests).toHaveLength(2));
    expect(Object.fromEntries(requests[1] ?? [])).toEqual({
      q: 'an',
      page: '1',
      limit: '50',
      status: EUserAccountStatus.Active,
      sortDirection: 'asc',
    });

    await press();
    expect(header).toHaveAttribute('aria-sort', 'descending');
    await waitFor(() => expect(requests.at(-1)?.get('sortDirection')).toBe('desc'));
    await press();
    expect(header).toHaveAttribute('aria-sort', 'ascending');
  });

  it('keeps the order when a filter changes (H67)', async () => {
    const requests = renderList('?sortDirection=desc');
    await findNameLink();
    await chooseOption('Lọc theo trạng thái', 'Trạng thái: Đã khóa');

    await waitFor(() => expect(requests.at(-1)?.get('status')).toBe(EUserAccountStatus.Locked));
    expect(requests.at(-1)?.get('sortDirection')).toBe('desc');
  });

  it('says who never logged in, and names each status (H58)', async () => {
    renderList();
    const row = (await findNameLink('Thành Be')).closest('tr');
    const cells = within(row as HTMLElement).getAllByRole('cell');
    expect(cells[4]).toHaveTextContent(/^Chưa có$/);
    expect(cells[5]).toHaveTextContent('Đã khóa');
  });

  it('says when a temporary password still to be used stops working (H58)', async () => {
    const temporaryPasswordUntil = '2026-12-24T09:47:00.000Z';
    renderList('', {
      ...userPageFixture,
      items: [
        { ...userListItemFixture, lastLoginAt: null, temporaryPasswordUntil },
        { ...userListItemFixture, id: 'u-back', name: 'Đã từng vào', temporaryPasswordUntil },
      ],
    });
    const lastLoginOf = async (name?: string): Promise<HTMLElement | undefined> => {
      const row = (await findNameLink(name)).closest('tr');
      return within(row as HTMLElement).getAllByRole('cell')[4];
    };

    expect(await lastLoginOf()).toHaveTextContent(
      /^Chưa có\s*Mật khẩu tạm hết hạn lúc 16:47 24\/12\/2026$/,
    );
    expect(await lastLoginOf('Đã từng vào')).toHaveTextContent(
      /^12\/01\/2027 08:02\s*Mật khẩu tạm hết hạn lúc 16:47 24\/12\/2026$/,
    );
  });

  it('still lists users answered by the backend before the end of passwords was sent (H58)', async () => {
    const { temporaryPasswordUntil: _end, ...older } = userListItemFixture;
    renderList('', { ...userPageFixture, items: [older as IUserListItem] });

    const row = (await findNameLink()).closest('tr');
    expect(within(row as HTMLElement).getAllByRole('cell')[4]).toHaveTextContent(
      /^12\/01\/2027 08:02$/,
    );
  });

  it('shows a temporary lock as its own status', async () => {
    renderList('', {
      ...userPageFixture,
      items: [{ ...userListItemFixture, status: EUserAccountStatus.TempLocked }],
    });
    const row = (await findNameLink()).closest('tr');
    expect(within(row as HTMLElement).getByText('Tạm khóa')).toBeInTheDocument();
  });

  it('says so when no row matches (H02)', async () => {
    renderList('?q=zzz', NO_USERS);
    expect(await screen.findByText(EMPTY_LINE)).toBeInTheDocument();
  });

  it('says there is no data yet when nothing is searched (E91, TASK-1570)', async () => {
    renderList('', NO_USERS);
    expect(await screen.findByText('Chưa có dữ liệu')).toBeInTheDocument();
    expect(screen.queryByText(EMPTY_LINE)).not.toBeInTheDocument();
  });

  it.each(['?departmentId=d-1', '?role=ACCOUNTANT', '?status=LOCKED'])(
    'takes %s for a filter that finds nothing (E92)',
    async (search) => {
      renderList(search, NO_USERS);
      expect(await screen.findByText(EMPTY_LINE)).toBeInTheDocument();
    },
  );

  it('never says there is no data for a page past the last one (E93)', async () => {
    renderList('?page=9', {
      items: [],
      meta: { page: 9, limit: 50, total: 2, totalPages: 1 },
    });
    expect(await screen.findByText(EMPTY_LINE)).toBeInTheDocument();
  });

  it('searches by name or email once typing pauses, from the first page (H02)', async () => {
    const requests = renderList('?page=3');
    await findNameLink();

    await userEvent.type(
      screen.getByRole('searchbox', { name: 'Tìm theo họ tên hoặc email' }),
      'thanh',
    );

    await waitFor(() => expect(requests.at(-1)?.get('q')).toBe('thanh'));
    expect(requests[0]?.get('page')).toBe('3');
    expect(requests.at(-1)?.get('page')).toBe('1');
    expect(requests.filter((query) => query.has('q'))).toHaveLength(1);
  });

  it('filters by a department of the working company (H02)', async () => {
    const requests = renderList('?page=2');
    await findNameLink();

    await chooseOption('Lọc theo phòng ban', 'Phòng ban: Bộ phận QC');

    await waitFor(() => expect(requests.at(-1)?.get('departmentId')).toBe('d-qc'));
    expect(requests.at(-1)?.get('page')).toBe('1');
  });

  it('filters by role (H02)', async () => {
    const requests = renderList();
    await findNameLink();

    await chooseOption('Lọc theo vai trò', 'Vai trò: Quản trị');

    await waitFor(() => expect(requests.at(-1)?.get('role')).toBe(ECompanyRole.CompanyAdmin));
  });

  it('filters by status, and shows everyone again (H02)', async () => {
    const requests = renderList();
    await findNameLink();
    expect(requests[0]?.has('status')).toBe(false);

    await chooseOption('Lọc theo trạng thái', 'Trạng thái: Tạm khóa');
    await waitFor(() => expect(requests.at(-1)?.get('status')).toBe(EUserAccountStatus.TempLocked));

    await chooseOption('Lọc theo trạng thái', 'Trạng thái: Tất cả');
    await waitFor(() => expect(requests.at(-1)?.has('status')).toBe(false));
  });

  it('reads the filters and the page from the URL', async () => {
    const requests = renderList(`?q=qc&role=${ECompanyRole.Manager}&status=LOCKED&page=2`);
    await findNameLink();

    expect(Object.fromEntries(requests[0] ?? [])).toEqual({
      q: 'qc',
      role: ECompanyRole.Manager,
      status: EUserAccountStatus.Locked,
      page: '2',
      limit: '50',
    });
    expect(screen.getByRole('searchbox')).toHaveValue('qc');
    expect(screen.getByRole('combobox', { name: 'Lọc theo vai trò' })).toHaveTextContent(
      'Vai trò: Quản lý',
    );
  });

  it('opens the next page', async () => {
    const requests = renderList('', {
      ...userPageFixture,
      meta: { page: 1, limit: 50, total: 120, totalPages: 3 },
    });
    await findNameLink();
    expect(screen.getByText('1 – 50')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Trang trước' })).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: 'Trang sau' }));

    await waitFor(() => expect(requests.at(-1)?.get('page')).toBe('2'));
  });

  it('shows the loading state, then the way to try again when the list fails', async () => {
    let isFailing = true;
    server.use(
      http.get('*/api/backend/auth/me', () => HttpResponse.json(sessionUserFixture)),
      http.get('*/api/backend/users', () =>
        isFailing
          ? HttpResponse.json({ code: 'INTERNAL_ERROR', requestId: 'req-7' }, { status: 500 })
          : HttpResponse.json(userPageFixture),
      ),
    );
    renderWithProviders(
      <UserList
        loading={<p>loading users</p>}
        renderError={({ onRetry, requestId }) => (
          <button onClick={onRetry} type="button">
            retry {requestId}
          </button>
        )}
      />,
      { locale: 'vi' },
    );
    expect(screen.getByText('loading users')).toBeInTheDocument();

    const retry = await screen.findByRole('button', { name: 'retry req-7' });
    isFailing = false;
    await userEvent.click(retry);

    expect(await findNameLink()).toBeInTheDocument();
  });
});
