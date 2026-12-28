import {
  EApiErrorCode,
  ELockStatus,
  EPeriodLedgerCheckOutcome,
  EPeriodLockAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import {
  choosePeriodAction,
  makeFiscalYear,
  makeMonthlyPeriods,
  NO_PERIOD_RIGHTS,
  renderFiscalYearApp,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { routes } from '../router';

import type { IAccountingPeriodListItem, IPeriodLockEventView } from '@finny/shared';

const ROUTE = '/catalogs/fiscal-years/y-2025?status=all';
const NEW_HASH = `c27d91e45a0b${'1'.repeat(52)}`;
const OLD_HASH = `9f3a0b1277c8${'2'.repeat(52)}`;

const makePeriods = (): IAccountingPeriodListItem[] =>
  makeMonthlyPeriods(2025, 6).map((period) =>
    period.number === 7
      ? {
          ...period,
          status: ELockStatus.Locked,
          lockedByName: 'Trần Thị Hạnh',
          lockedAt: '2025-08-05T02:00:00.000Z',
          ledgerHash: NEW_HASH,
          rights: { ...NO_PERIOD_RIGHTS, canCheckLedger: true },
        }
      : period,
  );

const makeEvent = (overrides: Partial<IPeriodLockEventView>): IPeriodLockEventView => ({
  id: 'e-1',
  action: EPeriodLockAction.Lock,
  actorName: 'Trần Thị Hạnh',
  occurredAt: '2025-08-05T02:00:00.000Z',
  reason: null,
  ledgerHash: OLD_HASH,
  unclassifiedCashCount: 0,
  unclassifiedCashTotal: 0,
  isLedgerChanged: false,
  ...overrides,
});

const HISTORY = [
  makeEvent({
    id: 'e-3',
    occurredAt: '2025-09-07T09:45:00.000Z',
    ledgerHash: NEW_HASH,
    isLedgerChanged: true,
    unclassifiedCashCount: 2,
    unclassifiedCashTotal: 7_500_000,
  }),
  makeEvent({
    id: 'e-2',
    action: EPeriodLockAction.Reopen,
    occurredAt: '2025-09-06T01:30:00.000Z',
    reason: 'Sửa BT-2025-00031 ghi nhầm tài khoản',
    ledgerHash: null,
  }),
  makeEvent({ id: 'e-1' }),
];

const july = async () => {
  const rows = within(await screen.findByRole('table')).getAllByRole('row');
  return rows[7] as HTMLElement;
};

const renderHistory = () => {
  const app = renderFiscalYearApp({
    routes,
    years: [makeFiscalYear()],
    route: ROUTE,
    periods: makePeriods(),
  });
  server.use(
    http.get('*/api/backend/accounting-periods/:id/history', () => HttpResponse.json(HISTORY)),
  );
  return app;
};

describe('Lịch sử và Kiểm tra sổ (FIN-02 UC 4.4; Figma 752:24732, 1475:269359)', () => {
  beforeEach(() => {
    stubModalDialogs();
  });

  it('H24 lists the locks and reopenings newest first, the changed ledger marked', async () => {
    renderHistory();

    await choosePeriodAction(await july(), 'Lịch sử');
    const dialog = await screen.findByRole('dialog', { name: 'Lịch sử kỳ 07/2025' });
    const table = await within(dialog).findByRole('table');

    expect(
      within(dialog).getByText('Hoàn Long · các lần khóa và mở lại, mới nhất ở trên'),
    ).toBeInTheDocument();
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual(['Thao tác', 'Người làm', 'Thời điểm', 'Lý do', 'Mã kiểm tra sổ']);
    const rows = within(table).getAllByRole('row').slice(1);
    const cellsOf = (row: HTMLElement | undefined) =>
      within(row as HTMLElement)
        .getAllByRole('cell')
        .map((cell) => cell.textContent);
    expect(rows.map((row) => cellsOf(row)[0])).toEqual(['Khóa kỳ', '', 'Mở lại kỳ', 'Khóa kỳ']);
    expect(rows[0]).toHaveTextContent('07/09/2025 16:45');
    expect(rows[0]).toHaveTextContent('C27D-91E4-5A0B');
    expect(rows[0]).toHaveTextContent('Còn 2 dòng tiền Chưa phân loại, tổng 7.500.000 đ');
    // Figma 752:24732: the label is a line of its own under the lock, in the column "Lý do".
    expect(cellsOf(rows[1])).toEqual(['', '', '', 'Sổ đã thay đổi so với lần khóa trước', '']);
    expect(rows[2]).toHaveTextContent('Sửa BT-2025-00031 ghi nhầm tài khoản');
    expect(rows[3]).toHaveTextContent('9F3A-0B12-77C8');
    expect(screen.getAllByText('Sổ đã thay đổi so với lần khóa trước')).toHaveLength(1);
  });

  it('R27 offers no way to change or delete a line of the history', async () => {
    renderHistory();

    await choosePeriodAction(await july(), 'Lịch sử');
    const dialog = await screen.findByRole('dialog', { name: 'Lịch sử kỳ 07/2025' });
    await within(dialog).findByRole('table');

    expect(
      within(dialog)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Đóng']);
  });

  /** Answers "Kiểm tra sổ" of 07/2025 with `outcome`. */
  const answerCheck = (outcome: EPeriodLedgerCheckOutcome) =>
    server.use(
      http.post('*/api/backend/accounting-periods/:id/ledger-check', () =>
        HttpResponse.json({
          periodId: 'p-2025-07',
          period: '2025-07',
          isMatched: outcome === EPeriodLedgerCheckOutcome.Matched,
          outcome,
          checkedAt: '2025-10-01T01:00:00.000Z',
        }),
      ),
    );

  it('H25 "Kiểm tra sổ" says the ledger has not changed since the lock', async () => {
    renderHistory();
    answerCheck(EPeriodLedgerCheckOutcome.Matched);

    await choosePeriodAction(await july(), 'Kiểm tra sổ');

    expect(
      await screen.findByText('Sổ kế toán kỳ 07/2025 không thay đổi từ lúc khóa kỳ'),
    ).toBeInTheDocument();
  });

  it('H26 says on the page that the ledger was changed outside Finny (issue #37, "Chưa có FIN-21")', async () => {
    renderHistory();
    answerCheck(EPeriodLedgerCheckOutcome.Changed);

    await choosePeriodAction(await july(), 'Kiểm tra sổ');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Sổ kế toán kỳ 07/2025 đã bị sửa ngoài Finny sau khi khóa kỳ. Finny đã báo Tổng giám đốc. Hãy báo Kế toán trưởng kiểm tra lại sổ kỳ này',
    );
  });

  it('US-05 E51 a check that matches takes the red sentence before it off the page', async () => {
    renderHistory();
    answerCheck(EPeriodLedgerCheckOutcome.Changed);
    await choosePeriodAction(await july(), 'Kiểm tra sổ');
    await screen.findByRole('alert');

    answerCheck(EPeriodLedgerCheckOutcome.Matched);
    await choosePeriodAction(await july(), 'Kiểm tra sổ');

    await screen.findByText('Sổ kế toán kỳ 07/2025 không thay đổi từ lúc khóa kỳ');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  describe('US-05 two locked periods', () => {
    /** Answers each period with its own outcome, as the backend does. */
    const answerEach = (outcomes: Record<string, EPeriodLedgerCheckOutcome>) =>
      server.use(
        http.post('*/api/backend/accounting-periods/:id/ledger-check', ({ params }) => {
          const id = String(params.id);
          const outcome = outcomes[id] ?? EPeriodLedgerCheckOutcome.Matched;
          return HttpResponse.json({
            periodId: id,
            period: id.replace('p-', ''),
            isMatched: outcome === EPeriodLedgerCheckOutcome.Matched,
            outcome,
            checkedAt: '2025-10-01T01:00:00.000Z',
          });
        }),
      );
    const renderTwoLocked = () =>
      renderFiscalYearApp({
        routes,
        years: [makeFiscalYear()],
        route: ROUTE,
        periods: makePeriods().map((period) =>
          period.number === 8
            ? {
                ...period,
                status: ELockStatus.Locked,
                rights: { ...NO_PERIOD_RIGHTS, canCheckLedger: true },
              }
            : period,
        ),
      });
    const august = async () => (await screen.findByText('01/08/2025')).closest('tr') as HTMLElement;
    const { Changed, Matched } = EPeriodLedgerCheckOutcome;

    it('E52 a check that matches at another period keeps the red sentence', async () => {
      renderTwoLocked();
      answerEach({ 'p-2025-07': Changed, 'p-2025-08': Matched });

      await choosePeriodAction(await july(), 'Kiểm tra sổ');
      await screen.findByRole('alert');
      await choosePeriodAction(await august(), 'Kiểm tra sổ');

      await screen.findByText('Sổ kế toán kỳ 08/2025 không thay đổi từ lúc khóa kỳ');
      expect(screen.getByRole('alert')).toHaveTextContent('07/2025');
    });

    it('E53 two periods changed are both told, and each goes when it matches again', async () => {
      renderTwoLocked();
      answerEach({ 'p-2025-07': Changed, 'p-2025-08': Changed });

      await choosePeriodAction(await july(), 'Kiểm tra sổ');
      await screen.findByRole('alert');
      await choosePeriodAction(await august(), 'Kiểm tra sổ');
      await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(2));

      answerEach({ 'p-2025-07': Matched, 'p-2025-08': Changed });
      await choosePeriodAction(await july(), 'Kiểm tra sổ');

      await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(1));
      expect(screen.getByRole('alert')).toHaveTextContent('08/2025');
    });
  });

  it('a check that fails unexpectedly says so with the reference code (FIN-01 mục 6 dòng 14)', async () => {
    renderHistory();
    server.use(
      http.post('*/api/backend/accounting-periods/:id/ledger-check', () =>
        HttpResponse.json(
          { code: EApiErrorCode.Internal, requestId: 'E20270115-0932' },
          { status: 500 },
        ),
      ),
    );

    await choosePeriodAction(await july(), 'Kiểm tra sổ');

    expect(
      await screen.findByText(
        'Hệ thống gặp lỗi, mã tra cứu E20270115-0932. Hãy thử lại hoặc gửi mã này cho quản trị viên',
      ),
    ).toBeInTheDocument();
  });

  it('a check that got no answer never says that data was not saved', async () => {
    renderHistory();
    server.use(
      http.post('*/api/backend/accounting-periods/:id/ledger-check', () => HttpResponse.error()),
    );

    await choosePeriodAction(await july(), 'Kiểm tra sổ');

    expect(
      await screen.findByText('Không kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Dữ liệu chưa được lưu/)).not.toBeInTheDocument();
  });

  it('R28 a refused check says why', async () => {
    renderHistory();
    server.use(
      http.post('*/api/backend/accounting-periods/:id/ledger-check', () =>
        HttpResponse.json(
          { code: EApiErrorCode.PeriodNotLocked, mentions: ['2025-07'] },
          { status: 409 },
        ),
      ),
    );

    await choosePeriodAction(await july(), 'Kiểm tra sổ');

    expect(await screen.findByText('Kỳ 07/2025 đang mở. Hãy tải lại trang')).toBeInTheDocument();
  });
});

describe('a period never locked', () => {
  beforeEach(() => {
    stubModalDialogs();
  });

  it('shows the head of the history with no line and no sentence of its own', async () => {
    renderFiscalYearApp({
      routes,
      years: [makeFiscalYear()],
      route: ROUTE,
      periods: makePeriods(),
    });
    server.use(
      http.get('*/api/backend/accounting-periods/:id/history', () => HttpResponse.json([])),
    );

    const rows = within(await screen.findByRole('table')).getAllByRole('row');
    await choosePeriodAction(rows[8] as HTMLElement, 'Lịch sử');
    const dialog = await screen.findByRole('dialog', { name: 'Lịch sử kỳ 08/2025' });
    const table = await within(dialog).findByRole('table');

    expect(within(table).getAllByRole('row')).toHaveLength(1);
    expect(within(dialog).queryByText('Kỳ này chưa có lần khóa hay mở lại nào')).toBeNull();
  });
});
