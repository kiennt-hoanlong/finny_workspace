import { EAttentionNote, ECompanyRole, EReviewAccountStatus } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { formatVnDate } from '@/lib';
import { hoanLongFixture, mindraFixture, renderWithProviders, server } from '@/test-utils';

import { AccessReviewList } from './access-review-list';
import { AccessReviewToolbar } from './access-review-toolbar';
import { PrintAccessReviewButton } from './print-access-review-button';

import type { IAccessReviewFilters, IAccessReviewRow } from '@finny/shared';

const lockedRow: IAccessReviewRow = {
  key: 'a-1',
  userId: 'u-qc',
  userName: 'Thành Be',
  accountStatus: EReviewAccountStatus.Locked,
  companyId: mindraFixture.id,
  companyName: mindraFixture.name,
  role: ECompanyRole.Requester,
  roleName: 'Người lập phiếu',
  employeeLabel: null,
  cashSourceLabel: null,
  assignedByName: 'Trung Anh',
  assignedAt: '2027-01-05T02:00:00.000Z',
  notes: [EAttentionNote.LockedWithRoles],
};

/** A row of its own about a company (step 3): no user, no role, no assigner. */
const companyRow: IAccessReviewRow = {
  key: 'c-1',
  userId: null,
  userName: null,
  accountStatus: null,
  companyId: hoanLongFixture.id,
  companyName: hoanLongFixture.name,
  role: null,
  roleName: null,
  employeeLabel: null,
  cashSourceLabel: null,
  assignedByName: null,
  assignedAt: null,
  notes: [EAttentionNote.DualRoleNotReviewed],
};

const filters: IAccessReviewFilters = {
  companies: [
    { id: hoanLongFixture.id, name: hoanLongFixture.name },
    { id: mindraFixture.id, name: mindraFixture.name },
  ],
  roles: [
    { role: ECompanyRole.ChiefAccountant, name: 'Kế toán trưởng' },
    { role: ECompanyRole.Requester, name: 'Người lập phiếu' },
  ],
};

const NO_MATCH = 'Không tìm thấy kết quả phù hợp';

const envelope = (rows: IAccessReviewRow[]) => ({
  success: true,
  data: rows,
  meta: { page: 1, limit: 50, total: rows.length, totalPages: rows.length > 0 ? 1 : 0 },
});

const renderReview = (searchParams = '', rows: IAccessReviewRow[] = [lockedRow, companyRow]) => {
  const requests: URLSearchParams[] = [];
  const prints: unknown[] = [];
  server.use(
    http.get('*/api/backend/access-review/filters', () =>
      HttpResponse.json({ success: true, data: filters }),
    ),
    http.get('*/api/backend/access-review', ({ request }) => {
      requests.push(new URL(request.url).searchParams);
      return HttpResponse.json(envelope(rows));
    }),
    http.post('*/api/backend/access-review/prints', async ({ request }) => {
      prints.push(await request.json());
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const view = renderWithProviders(
    <>
      <PrintAccessReviewButton />
      <AccessReviewToolbar />
      <AccessReviewList loading={<p>loading</p>} renderError={() => <p>error</p>} />
    </>,
    { locale: 'vi', searchParams, hasUrlMemory: true },
  );
  return { requests, prints, router: view.router };
};

const chooseOption = async (field: string, option: string): Promise<void> => {
  await userEvent.click(screen.getByRole('combobox', { name: field }));
  await userEvent.click(screen.getByRole('option', { name: option }));
};

describe('AccessReviewList', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows one row per assignment with the columns of the review, 50 rows a page (H18, H24)', async () => {
    const { requests } = renderReview();

    const table = await screen.findByRole('table');
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual([
      'Người dùng',
      'Trạng thái tài khoản',
      'Pháp nhân',
      'Vai trò',
      'Cần chú ý',
      'Người gán',
      'Ngày gán',
    ]);
    const link = within(table).getByRole('link', { name: 'Thành Be' });
    expect(link).toHaveAttribute('href', '/system/users/u-qc');
    const row = within(link.closest('tr') as HTMLElement);
    expect(row.getByText('Đã khóa')).toBeInTheDocument();
    expect(row.getByText('Mindra')).toBeInTheDocument();
    expect(row.getByText('Người lập phiếu')).toBeInTheDocument();
    expect(row.getByText('Tài khoản Đã khóa còn giữ vai trò')).toBeInTheDocument();
    expect(row.getByText('Trung Anh')).toBeInTheDocument();
    expect(row.getByText(formatVnDate(new Date(lockedRow.assignedAt ?? '')))).toBeInTheDocument();
    expect(requests[0]?.get('limit')).toBe('50');
    expect(requests[0]?.get('page')).toBe('1');
  });

  it('names the cash source of a custodian no longer eligible, and the sources an accountant keeps (FIN-02 H95, H96)', async () => {
    const custodianRow: IAccessReviewRow = {
      ...companyRow,
      key: 'cash-source:cs-1',
      cashSourceLabel: 'TM-HL Quỹ tiền mặt Hoàn Long',
      notes: [EAttentionNote.CustodianIneligible],
    };
    const keeperRow: IAccessReviewRow = {
      ...lockedRow,
      key: 'a-2',
      accountStatus: EReviewAccountStatus.Active,
      roleName: 'Kế toán trưởng',
      cashSourceLabel: 'TM-HL Quỹ tiền mặt Hoàn Long',
      notes: [EAttentionNote.DualRole],
    };
    renderReview('', [keeperRow, custodianRow]);

    const table = within(await screen.findByRole('table'));
    const own = await table.findByText('Người giữ quỹ không còn đủ điều kiện');
    expect(
      within(own.closest('tr') as HTMLElement)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual([
      'TM-HL Quỹ tiền mặt Hoàn Long',
      '',
      'Hoàn Long',
      '',
      'Người giữ quỹ không còn đủ điều kiện',
      '',
      '',
    ]);
    expect(table.getByText('Được kiêm nhiệm: TM-HL Quỹ tiền mặt Hoàn Long')).toBeInTheDocument();
  });

  it('opens the user page from a cell of the row that is no link (H24)', async () => {
    const { router } = renderReview();
    const table = within(await screen.findByRole('table'));

    await userEvent.click(await table.findByText('Người lập phiếu'));

    await waitFor(() => expect(router.state.location.pathname).toBe('/system/users/u-qc'));
  });

  it('opens nothing from a row about a company (H24)', async () => {
    const { router } = renderReview();
    const table = within(await screen.findByRole('table'));
    const before = router.state.location.pathname;

    await userEvent.click(await table.findByText('Được kiêm nhiệm chưa rà lại'));

    expect(router.state.location.pathname).toBe(before);
  });

  it('opens the user page once when the name itself is clicked', async () => {
    const { router } = renderReview();
    const table = within(await screen.findByRole('table'));
    const visited = new Set<string>();
    const stop = router.subscribe(({ location }) => visited.add(location.key));

    await userEvent.click(await table.findByRole('link', { name: 'Thành Be' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/system/users/u-qc'));
    stop();
    expect(visited.size).toBe(1);
  });

  it('leaves the role and assigner of a row about a company empty (H22)', async () => {
    renderReview();

    const note = await within(await screen.findByRole('table')).findByText(
      'Được kiêm nhiệm chưa rà lại',
    );
    const cells = within(note.closest('tr') as HTMLElement).getAllByRole('cell');
    expect(cells.map((cell) => cell.textContent)).toEqual([
      '',
      '',
      'Hoàn Long',
      '',
      'Được kiêm nhiệm chưa rà lại',
      '',
      '',
    ]);
  });

  it('asks again for each filter, from page 1 (H19)', async () => {
    const { requests } = renderReview('?page=2');
    await screen.findByRole('table');

    await chooseOption('Pháp nhân', 'Pháp nhân: Hoàn Long');
    await chooseOption('Vai trò', 'Vai trò: Kế toán trưởng');
    await chooseOption('Trạng thái tài khoản', 'Trạng thái tài khoản: Đã khóa');

    await waitFor(() => expect(requests.at(-1)?.get('accountStatus')).toBe('LOCKED'));
    const last = requests.at(-1);
    expect(last?.get('companyId')).toBe(hoanLongFixture.id);
    expect(last?.get('role')).toBe(ECompanyRole.ChiefAccountant);
    expect(last?.get('page')).toBe('1');
  });

  it('starts from the role and company the roles page links with (step 2)', async () => {
    const { requests } = renderReview(
      `?role=${ECompanyRole.ChiefAccountant}&companyId=${mindraFixture.id}`,
    );
    await screen.findByRole('table');

    expect(requests[0]?.get('role')).toBe(ECompanyRole.ChiefAccountant);
    expect(requests[0]?.get('companyId')).toBe(mindraFixture.id);
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Vai trò' })).toHaveTextContent(
        'Vai trò: Kế toán trưởng',
      ),
    );
  });

  it('keeps only the rows that need attention and counts them in the header (H20)', async () => {
    const { requests } = renderReview();
    await screen.findByRole('table');
    expect(screen.queryByText('Dòng cần chú ý')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Chỉ hiện dòng cần chú ý' }));

    await waitFor(() => expect(requests.at(-1)?.get('onlyAttention')).toBe('true'));
    expect(await screen.findByText('Dòng cần chú ý')).toBeInTheDocument();
    expect(screen.getByText('2 dòng')).toBeInTheDocument();
  });

  it('says nothing needs attention when no row is left (E22, 3a)', async () => {
    renderReview('?onlyAttention=true', []);

    expect(await screen.findByText('Không có trường hợp nào cần chú ý')).toBeInTheDocument();
    expect(
      screen.getByText('Bỏ chọn "Chỉ hiện dòng cần chú ý" để xem mọi lần gán vai trò.'),
    ).toBeInTheDocument();
    expect(screen.getByText('0 dòng')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it.each([
    ['company', `?companyId=${mindraFixture.id}`],
    ['role', `?role=${ECompanyRole.ChiefAccountant}`],
    ['account status', `?accountStatus=${EReviewAccountStatus.Locked}`],
  ])('says nothing matches the %s filter alone (E69)', async (_filter, searchParams) => {
    renderReview(searchParams, []);

    expect(await screen.findByText(NO_MATCH)).toBeVisible();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('keeps the sentence of 3a when another filter is on too (E69)', async () => {
    renderReview(`?onlyAttention=true&companyId=${mindraFixture.id}`, []);

    expect(await screen.findByText('Không có trường hợp nào cần chú ý')).toBeVisible();
    expect(screen.queryByText(NO_MATCH)).not.toBeInTheDocument();
  });

  it('does not say nothing matches when nothing is filtered (E69)', async () => {
    renderReview('', []);

    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(screen.queryByText(NO_MATCH)).not.toBeInTheDocument();
  });

  it('loads, and says nothing of the new filter, while an empty list gives way to it (E69)', async () => {
    const held = Promise.withResolvers<null>();
    renderReview('?onlyAttention=true', []);
    await screen.findByText('Không có trường hợp nào cần chú ý');
    server.use(
      http.get('*/api/backend/access-review', async () => {
        await held.promise;
        return HttpResponse.json(envelope([lockedRow]));
      }),
    );

    await chooseOption('Pháp nhân', 'Pháp nhân: Mindra');
    await userEvent.click(screen.getByRole('checkbox', { name: 'Chỉ hiện dòng cần chú ý' }));

    expect(await screen.findByText('loading')).toBeInTheDocument();
    expect(screen.queryByText(NO_MATCH)).not.toBeInTheDocument();

    held.resolve(null);
    expect(await screen.findByRole('link', { name: 'Thành Be' })).toBeInTheDocument();
  });

  it('records the print with the filters in use, then prints (H25)', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    const { prints } = renderReview(`?companyId=${mindraFixture.id}&onlyAttention=true`);
    await screen.findByRole('table');

    await userEvent.click(screen.getByRole('button', { name: 'In' }));

    await waitFor(() => expect(print).toHaveBeenCalledTimes(1));
    expect(prints).toEqual([{ companyId: mindraFixture.id, onlyAttention: true }]);
  });

  it('does not print when the print could not be recorded', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    renderReview();
    server.use(
      http.post('*/api/backend/access-review/prints', () =>
        HttpResponse.json({ code: 'PERMISSION_DENIED', message: 'no' }, { status: 403 }),
      ),
    );
    await screen.findByRole('table');

    await userEvent.click(screen.getByRole('button', { name: 'In' }));

    expect(
      await screen.findByText('Bạn không có quyền thực hiện thao tác này.'),
    ).toBeInTheDocument();
    expect(print).not.toHaveBeenCalled();
  });
});
