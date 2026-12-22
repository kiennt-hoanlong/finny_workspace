import { EApiErrorCode, ELockStatus, EPermissionAction } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  hoanLongFixture,
  makeFiscalYear,
  makeMonthlyPeriods,
  NO_PERIOD_RIGHTS,
  renderFiscalYearApp,
  server,
} from '@/test-utils';

import { routes } from '../router';

import type { IAccountingPeriodListItem } from '@finny/shared';

const Y2025 = makeFiscalYear();
const ROUTE = '/catalogs/fiscal-years/y-2025';
const ALL_ROUTE = `${ROUTE}?status=all`;
const LOCKED_BY = { lockedByName: 'Trần Thị Hạnh', lockedAt: '2025-08-05T02:00:00.000Z' };

/** 2025 from 07/2025: 01 to 06 locked from the start, 07 locked last, 08 to 12 open. */
const withLastLocked = (
  overrides: Partial<IAccountingPeriodListItem> = {},
): IAccountingPeriodListItem[] =>
  makeMonthlyPeriods(2025, 6).map((period) => {
    if (period.number === 7) {
      return { ...period, status: ELockStatus.Locked, ...LOCKED_BY, ...overrides };
    }
    if (period.number === 8) {
      return { ...period, rights: { ...NO_PERIOD_RIGHTS, canLock: true } };
    }
    return period;
  });

const renderPeriods = (options: Partial<Parameters<typeof renderFiscalYearApp>[0]> = {}) =>
  renderFiscalYearApp({ routes, years: [Y2025], route: ROUTE, ...options });

const cellsOf = (row: HTMLElement): (string | null)[] =>
  within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent);

describe('Danh sách kỳ của năm tài chính (FIN-02 UC 4.3 bước 7, Figma 752:24732)', () => {
  it('H04 shows the year in the title and the way back in the breadcrumb', async () => {
    renderPeriods();

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Danh sách kỳ của năm tài chính 2025' }),
    ).toBeInTheDocument();
    const crumbs = screen.getByRole('navigation', { name: 'Đường dẫn' });
    expect(within(crumbs).getByRole('link', { name: 'Danh mục' })).toHaveAttribute(
      'href',
      '/catalogs',
    );
    expect(within(crumbs).getByRole('link', { name: 'Năm và kỳ' })).toHaveAttribute(
      'href',
      '/catalogs/fiscal-years',
    );
    expect(within(crumbs).getByText('2025')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('heading', { level: 1 }).parentElement).toHaveTextContent('Hoàn Long');
  });

  it('H01 opens on the open periods, period 1 first, each with "Lịch sử"', async () => {
    const { db } = renderPeriods();

    const table = await screen.findByRole('table');

    expect(screen.getByRole('combobox', { name: 'Trạng thái' })).toHaveTextContent('Đang mở');
    expect(db.periodRequests).toEqual([`?status=${ELockStatus.Open}`]);
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual([
      'Số thứ tự',
      'Ngày bắt đầu',
      'Ngày kết thúc',
      'Trạng thái',
      'Người khóa',
      'Thời điểm khóa',
      'Ghi chú',
      '',
    ]);
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(6);
    expect(within(rows[0] as HTMLElement).getAllByRole('cell')[0]).toHaveTextContent('7');
    rows.forEach((row) => expect(within(row).getByRole('button')).toHaveTextContent('Lịch sử'));
  });

  it('H01 "Tất cả" and "Đã khóa" read the periods again, kept in the address', async () => {
    const { db } = renderPeriods();
    await screen.findByRole('table');

    await userEvent.click(screen.getByRole('combobox', { name: 'Trạng thái' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Tất cả' }));

    await waitFor(() =>
      expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(13),
    );
    expect(db.periodRequests.at(-1)).toBe('');
    expect(window.location.search).toBe('?status=all');
  });

  it('E01 a filter that keeps no period says so in the body, with the head and filter kept', async () => {
    renderPeriods({ years: [makeFiscalYear({ lockedPeriodCount: 12 })] });

    expect(
      await screen.findByText('Không tìm thấy kỳ phù hợp. Hãy đổi bộ lọc'),
    ).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Trạng thái' })).toBeInTheDocument();
    expect(screen.getAllByRole('columnheader')).toHaveLength(8);
    expect(within(screen.getByRole('table')).queryByRole('button')).not.toBeInTheDocument();
  });

  it('H34 shows "Khóa kỳ", "Mở lại kỳ" and "Kiểm tra sổ" by the rights of each row', async () => {
    renderPeriods({
      route: ALL_ROUTE,
      periods: withLastLocked({
        rights: { ...NO_PERIOD_RIGHTS, canReopen: true, canCheckLedger: true },
      }),
    });

    const rows = within(await screen.findByRole('table')).getAllByRole('row');
    const actionsOf = (index: number) =>
      within(rows[index] as HTMLElement).getByRole('button').textContent;

    expect([actionsOf(7), actionsOf(8), actionsOf(9)]).toEqual([
      'Mở lại kỳ · Lịch sử · Kiểm tra sổ',
      'Khóa kỳ · Lịch sử',
      'Lịch sử',
    ]);
    await userEvent.click(within(rows[7] as HTMLElement).getByRole('button'));
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'Mở lại kỳ',
      'Lịch sử',
      'Kiểm tra sổ',
    ]);
  });

  it('kiểm thêm 21 puts the waiting reopen beside the status, never in "Ghi chú"', async () => {
    renderPeriods({
      route: ALL_ROUTE,
      periods: withLastLocked({
        pendingReopen: { requestId: 'r-1', requesterName: 'Trần Thị Hạnh', canWithdraw: true },
      }),
    });

    const rows = within(await screen.findByRole('table')).getAllByRole('row');
    const cells = within(rows[7] as HTMLElement).getAllByRole('cell');

    expect(cells[3]).toHaveTextContent('Đã khóaĐang chờ Tổng giám đốc xác nhận mở lại');
    expect(cells[6]).toHaveTextContent('');
    // Figma 752:25193: the label of the row stays "Lịch sử…"; "Rút đề nghị" is in its menu.
    await userEvent.click(within(rows[7] as HTMLElement).getByRole('button'));
    expect(screen.getByRole('menuitem', { name: 'Rút đề nghị' })).toBeInTheDocument();
  });

  it('R24 has no "Rút đề nghị" for whoever did not send the request', async () => {
    renderPeriods({
      route: ALL_ROUTE,
      periods: withLastLocked({
        pendingReopen: { requestId: 'r-1', requesterName: 'Trần Thị Hạnh', canWithdraw: false },
      }),
    });

    const rows = within(await screen.findByRole('table')).getAllByRole('row');
    await userEvent.click(within(rows[7] as HTMLElement).getByRole('button'));

    expect(screen.queryByRole('menuitem', { name: 'Rút đề nghị' })).not.toBeInTheDocument();
  });

  it('H02 a period locked from the start is "Đã khóa" with nobody who locked it', async () => {
    renderPeriods({ route: ALL_ROUTE });

    const rows = within(await screen.findByRole('table')).getAllByRole('row');

    expect(cellsOf(rows[6] as HTMLElement)).toEqual([
      '6',
      '01/06/2025',
      '30/06/2025',
      'Đã khóa',
      '',
      '',
      'Trước kỳ đầu tiên dùng Finny',
      'Lịch sử',
    ]);
    expect(cellsOf(rows[7] as HTMLElement)).toEqual([
      '7',
      '01/07/2025',
      '31/07/2025',
      'Đang mở',
      '',
      '',
      '',
      'Lịch sử',
    ]);
  });

  it('H02 a period locked from the start has neither "Mở lại kỳ" nor "Kiểm tra sổ"', async () => {
    renderPeriods({ route: ALL_ROUTE });

    const rows = within(await screen.findByRole('table')).getAllByRole('row');

    expect(
      within(rows[6] as HTMLElement)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Lịch sử']);
  });

  it('shows who locked a period and when, in Vietnam time', async () => {
    renderPeriods({
      route: ALL_ROUTE,
      periods: makeMonthlyPeriods(2025).map((period) =>
        period.number === 1
          ? {
              ...period,
              status: ELockStatus.Locked,
              lockedByName: 'Trần Thị Hạnh',
              lockedAt: '2025-02-05T02:00:00.000Z',
            }
          : period,
      ),
    });

    const rows = within(await screen.findByRole('table')).getAllByRole('row');

    expect(cellsOf(rows[1] as HTMLElement).slice(3)).toEqual([
      'Đã khóa',
      'Trần Thị Hạnh',
      '05/02/2025 09:00',
      '',
      'Lịch sử',
    ]);
  });

  it('says so when the year does not exist', async () => {
    renderPeriods({ route: '/catalogs/fiscal-years/y-none' });

    expect(
      await screen.findByRole('heading', { name: 'Không tìm thấy trang' }),
    ).toBeInTheDocument();
  });

  it('R26 refuses whoever may not view FIN-02', async () => {
    server.use(
      http.post('*/api/backend/access/screen-checks', () =>
        HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 }),
      ),
    );
    renderPeriods({ actions: [] });

    expect(
      await screen.findByText('Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên'),
    ).toBeInTheDocument();
  });

  it('R10, E37 an inactive company is read only: "Lịch sử" and "Kiểm tra sổ" stay', async () => {
    renderPeriods({
      route: ALL_ROUTE,
      actions: [EPermissionAction.View],
      company: { ...hoanLongFixture, isActive: false },
      periods: withLastLocked({
        rights: { ...NO_PERIOD_RIGHTS, canReopen: true, canCheckLedger: true },
      }),
    });

    expect(await screen.findByText('12 kỳ tháng')).toBeInTheDocument();
    const rows = within(screen.getByRole('table')).getAllByRole('row');
    expect(within(rows[7] as HTMLElement).getByRole('button')).toHaveTextContent(
      'Lịch sử · Kiểm tra sổ',
    );
    expect(within(rows[8] as HTMLElement).getByRole('button')).toHaveTextContent('Lịch sử');
  });
});

describe('the year has its statements issued (Figma 752:25193)', () => {
  const ISSUED = makeFiscalYear({ fsIssuedOn: '2026-03-28' });
  const NOTE_TITLE = 'Năm 2025 đã phát hành báo cáo tài chính ngày 28/03/2026';

  it('says under the table that the period waiting stays locked until the CEO confirms', async () => {
    renderPeriods({
      route: ALL_ROUTE,
      years: [ISSUED],
      periods: withLastLocked({
        pendingReopen: { requestId: 'r-1', requesterName: 'Trần Thị Hạnh', canWithdraw: true },
      }),
    });

    expect(await screen.findByText(NOTE_TITLE)).toBeInTheDocument();
    expect(
      screen.getByText(
        'Mở lại kỳ của năm này cần Tổng giám đốc xác nhận. Kỳ 07/2025 vẫn Đã khóa cho tới khi Tổng giám đốc xác nhận.',
      ),
    ).toBeInTheDocument();
  });

  it('has no note while no reopening waits (Figma 1475:268688)', async () => {
    renderPeriods({ route: ALL_ROUTE, years: [ISSUED], periods: withLastLocked() });

    await screen.findByRole('table');

    expect(screen.queryByText(NOTE_TITLE)).not.toBeInTheDocument();
  });
});
