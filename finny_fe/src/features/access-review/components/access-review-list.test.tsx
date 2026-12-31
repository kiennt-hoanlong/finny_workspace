import { EAttentionNote, ECompanyRole, EReviewAccountStatus } from '@finny/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { formatVnDate } from '@/lib';
import {
  hoanLongFixture,
  mindraFixture,
  renderWithProviders,
  server,
  sessionUserFixture,
} from '@/test-utils';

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
  isRoleWithoutScreen: false,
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
  isRoleWithoutScreen: false,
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

const envelope = (rows: IAccessReviewRow[]) => ({
  success: true,
  data: rows,
  meta: { page: 1, limit: 50, total: rows.length, totalPages: rows.length > 0 ? 1 : 0 },
});

/** 10:05 on 12/01/2027 in Vietnam. */
const PRINTED_AT = '2027-01-12T03:05:00.000Z';

const renderReview = (
  searchParams = '',
  rows: IAccessReviewRow[] = [lockedRow, companyRow],
  printed = rows,
) => {
  const requests: URLSearchParams[] = [];
  const prints: unknown[] = [];
  const printouts: URLSearchParams[] = [];
  server.use(
    http.get('*/api/backend/access-review/filters', () =>
      HttpResponse.json({ success: true, data: filters }),
    ),
    http.get('*/api/backend/access-review', ({ request }) => {
      requests.push(new URL(request.url).searchParams);
      return HttpResponse.json(envelope(rows));
    }),
    http.get('*/api/backend/access-review/printout', ({ request }) => {
      printouts.push(new URL(request.url).searchParams);
      return HttpResponse.json({ success: true, data: { printedAt: PRINTED_AT, rows: printed } });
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
  return { requests, prints, printouts, router: view.router };
};

const chooseOption = async (field: string, option: string): Promise<void> => {
  await userEvent.click(screen.getByRole('combobox', { name: field }));
  await userEvent.click(screen.getByRole('option', { name: option }));
};

describe('AccessReviewList', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('says beside the 90 days that the role has no screen yet (TASK-1525)', async () => {
    const notes = [EAttentionNote.Inactive90Days, EAttentionNote.DualRole];
    renderReview('?onlyAttention=true', [{ ...lockedRow, notes, isRoleWithoutScreen: true }]);

    expect(
      (
        await screen.findAllByText(
          'Không đăng nhập 90 ngày · Vai trò chưa có màn hình · Được kiêm nhiệm',
        )
      ).length,
    ).toBeGreaterThan(0);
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

  it('searches by name or email once typing pauses, from page 1 (Bảng 3.8, TASK-1519)', async () => {
    const { requests } = renderReview('?page=2&role=REQUESTER');
    await screen.findByRole('table');
    const box = screen.getByRole('searchbox', { name: 'Tìm theo họ tên hoặc email' });

    await userEvent.type(box, 'thanh');

    await waitFor(() => expect(requests.at(-1)?.get('q')).toBe('thanh'));
    expect(requests).toHaveLength(2);
    expect(requests.at(-1)?.get('page')).toBe('1');
    expect(requests.at(-1)?.get('role')).toBe(ECompanyRole.Requester);

    await userEvent.clear(box);
    await waitFor(() => expect(requests.at(-1)?.has('q')).toBe(false));
  });

  it('opens with the search of the URL in the box (TASK-1519)', async () => {
    const { requests } = renderReview('?q=lan');
    await screen.findByRole('table');
    const box = screen.getByRole('searchbox', { name: 'Tìm theo họ tên hoặc email' });
    expect(box).toHaveValue('lan');
    expect(requests[0]?.get('q')).toBe('lan');
  });

  it('says when a pasted search text was cut (MSG-CHUNG-20, TASK-1519)', async () => {
    renderReview();
    await screen.findByRole('table');
    const box = screen.getByRole('searchbox', { name: 'Tìm theo họ tên hoặc email' });

    await userEvent.click(box);
    await userEvent.paste('a'.repeat(300));

    expect(box).toHaveValue('a'.repeat(254));
    expect(
      screen.getByText('Ô tìm tối đa 254 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại'),
    ).toBeInTheDocument();
  });

  it.each([
    ['a search', '?q=khong+co', 'Không tìm thấy kết quả phù hợp'],
    ['a filter', '?accountStatus=LOCKED', 'Không tìm thấy kết quả phù hợp'],
    [
      'a search among the rows that need attention',
      '?q=khong+co&onlyAttention=true',
      'Không tìm thấy kết quả phù hợp',
    ],
    ['no search and no filter', '', 'Chưa có dữ liệu'],
  ])('says so when %s leaves no row (Bảng 3.8, TASK-1519)', async (_case, params, sentence) => {
    renderReview(params, []);

    expect(await screen.findByText(sentence)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByText('Không có trường hợp nào cần chú ý')).not.toBeInTheDocument();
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

  describe('In (step 5)', () => {
    const mockPrint = () => vi.spyOn(window, 'print').mockImplementation(() => undefined);
    const pressPrint = async (): Promise<void> => {
      await screen.findByRole('searchbox');
      await userEvent.click(screen.getByRole('button', { name: 'In' }));
    };
    const findPrintout = async (): Promise<HTMLElement> =>
      screen.findByRole('region', { name: 'Bản in Rà soát quyền' });

    it('records the print with the search and filters in use, then prints (H25)', async () => {
      const print = mockPrint();
      const { prints, printouts } = renderReview(
        `?companyId=${mindraFixture.id}&onlyAttention=true&q=be&page=2`,
      );

      await pressPrint();

      await waitFor(() => expect(print).toHaveBeenCalledTimes(1));
      expect(prints).toEqual([{ companyId: mindraFixture.id, onlyAttention: true, q: 'be' }]);
      expect(printouts.map((params) => Object.fromEntries(params))).toEqual([
        { companyId: mindraFixture.id, onlyAttention: 'true', q: 'be', page: '1' },
      ]);
    });

    it('prints every row and column under the time and the person (TASK-1522)', async () => {
      const print = mockPrint();
      const all = Array.from({ length: 64 }, (_, index) => ({
        ...lockedRow,
        key: `a-${index}`,
        userName: `Người ${index}`,
      }));
      let printedText: string | null = null;
      print.mockImplementation(() => {
        printedText = document.body.textContent;
      });
      renderReview('', all.slice(0, 50), [...all, companyRow]);

      await pressPrint();

      const printout = within(await findPrintout());
      expect(printout.getByText('In lúc 10:05 12/01/2027')).toBeInTheDocument();
      expect(await printout.findByText(`Người in: ${sessionUserFixture.name}`)).toBeInTheDocument();
      expect(printout.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
        'Người dùng',
        'Trạng thái tài khoản',
        'Pháp nhân',
        'Vai trò',
        'Cần chú ý',
        'Người gán',
        'Ngày gán',
      ]);
      const rows = printout.getAllByRole('row').slice(1);
      expect(rows).toHaveLength(65);
      expect(
        within(rows[63] as HTMLElement)
          .getAllByRole('cell')
          .map((cell) => cell.textContent),
      ).toEqual([
        'Người 63',
        'Đã khóa',
        'Mindra',
        'Người lập phiếu',
        'Tài khoản Đã khóa còn giữ vai trò',
        'Trung Anh',
        '05/01/2027',
      ]);
      // On the page when the browser is asked to print, not after.
      expect(printedText).toContain('Người 63');
    });

    it('says so on the print when the filters leave no row (TASK-1522)', async () => {
      const print = mockPrint();
      renderReview('?accountStatus=LOCKED', []);

      await pressPrint();

      await waitFor(() => expect(print).toHaveBeenCalledTimes(1));
      const printout = within(await findPrintout());
      expect(printout.getByText('Không tìm thấy kết quả phù hợp')).toBeInTheDocument();
    });

    it('takes the print off the page once printed, and prints again (TASK-1522)', async () => {
      const print = mockPrint();
      renderReview();
      await pressPrint();
      await findPrintout();

      fireEvent(window, new Event('afterprint'));
      await waitFor(() =>
        expect(screen.queryByRole('region', { name: 'Bản in Rà soát quyền' })).toBeNull(),
      );

      await pressPrint();
      await waitFor(() => expect(print).toHaveBeenCalledTimes(2));
    });

    it('does not print when the print could not be recorded', async () => {
      const print = mockPrint();
      renderReview();
      server.use(
        http.post('*/api/backend/access-review/prints', () =>
          HttpResponse.json({ code: 'PERMISSION_DENIED', message: 'no' }, { status: 403 }),
        ),
      );

      await pressPrint();

      expect(
        await screen.findByText('Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên'),
      ).toBeInTheDocument();
      expect(print).not.toHaveBeenCalled();
    });

    it('records nothing and does not print when the rows could not be read (TASK-1522)', async () => {
      const print = mockPrint();
      const { prints } = renderReview();
      server.use(
        http.get('*/api/backend/access-review/printout', () =>
          HttpResponse.json({ code: 'PERMISSION_DENIED', message: 'no' }, { status: 403 }),
        ),
      );

      await pressPrint();

      expect(
        await screen.findByText('Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên'),
      ).toBeInTheDocument();
      expect(prints).toEqual([]);
      expect(print).not.toHaveBeenCalled();
    });
  });
});
