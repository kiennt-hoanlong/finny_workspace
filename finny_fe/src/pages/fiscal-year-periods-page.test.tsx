import { EApiErrorCode, ELockStatus, EPermissionAction } from '@finny/shared';
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import {
  hoanLongFixture,
  makeFiscalYear,
  makeMonthlyPeriods,
  renderFiscalYearApp,
  server,
} from '@/test-utils';

import { routes } from '../router';

const Y2025 = makeFiscalYear();
const ROUTE = '/catalogs/fiscal-years/y-2025';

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

  it('H04 lists the twelve periods with their seven columns, and nothing to press', async () => {
    renderPeriods();

    const table = await screen.findByRole('table');

    expect(screen.getByText('12 kỳ tháng')).toBeInTheDocument();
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
    ]);
    expect(within(table).getAllByRole('row')).toHaveLength(13);
    expect(within(table).queryAllByRole('button')).toHaveLength(0);
  });

  it('H02 a period locked from the start is "Đã khóa" with nobody who locked it', async () => {
    renderPeriods();

    const rows = within(await screen.findByRole('table')).getAllByRole('row');

    expect(cellsOf(rows[6] as HTMLElement)).toEqual([
      '6',
      '01/06/2025',
      '30/06/2025',
      'Đã khóa',
      '',
      '',
      'Trước kỳ đầu tiên dùng Finny',
    ]);
    expect(cellsOf(rows[7] as HTMLElement)).toEqual([
      '7',
      '01/07/2025',
      '31/07/2025',
      'Đang mở',
      '',
      '',
      '',
    ]);
  });

  it('shows who locked a period and when, in Vietnam time', async () => {
    const [first, ...rest] = makeMonthlyPeriods(2025);
    renderPeriods({
      periods: [
        {
          ...first,
          id: 'p-1',
          number: 1,
          startDate: '2025-01-01',
          endDate: '2025-01-31',
          isPreLocked: false,
          status: ELockStatus.Locked,
          lockedByName: 'Trần Thị Hạnh',
          lockedAt: '2025-02-05T02:00:00.000Z',
        },
        ...rest,
      ],
    });

    const rows = within(await screen.findByRole('table')).getAllByRole('row');

    expect(cellsOf(rows[1] as HTMLElement).slice(3)).toEqual([
      'Đã khóa',
      'Trần Thị Hạnh',
      '05/02/2025 09:00',
      '',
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

  it('R28 shows the periods of an inactive company', async () => {
    renderPeriods({
      actions: [EPermissionAction.View],
      company: { ...hoanLongFixture, isActive: false },
    });

    expect(await screen.findByText('12 kỳ tháng')).toBeInTheDocument();
  });
});
