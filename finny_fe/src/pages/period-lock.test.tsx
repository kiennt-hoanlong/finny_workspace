import {
  EApiErrorCode,
  ELedgerCheckType,
  ELockStatus,
  EPeriodLockConditionCode,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  choosePeriodAction,
  findToast,
  focusAsOpened,
  hoanLongFixture,
  makeFiscalYear,
  makeMonthlyPeriods,
  NO_PERIOD_RIGHTS,
  renderFiscalYearApp,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { routes } from '../router';

import type {
  IAccountingPeriodListItem,
  IPeriodLockCondition,
  IPeriodLockInput,
  IPeriodLockPreview,
} from '@finny/shared';

const ROUTE = '/catalogs/fiscal-years/y-2025?status=all';
const AUGUST = 'p-2025-08';
const QUESTION = 'Khóa kỳ 08/2025 của Hoàn Long? Sau khi khóa không ghi sổ được vào kỳ này';

/** 2025 from 07/2025, 07 locked; 08 the one to lock. */
const makePeriods = (): IAccountingPeriodListItem[] =>
  makeMonthlyPeriods(2025, 6).map((period) => {
    if (period.number === 7) return { ...period, status: ELockStatus.Locked };
    if (period.number < 7) return period;
    return { ...period, rights: { ...NO_PERIOD_RIGHTS, canLock: true } };
  });

const CODES = Object.values(EPeriodLockConditionCode);

const makeConditions = (unmet: Partial<Record<string, string[]>> = {}): IPeriodLockCondition[] =>
  CODES.map((code, index) => ({
    number: index + 1,
    code,
    isMet: unmet[code] === undefined,
    mentions: unmet[code] ?? [],
    isAwaitingSource: false,
    ...(code === EPeriodLockConditionCode.PreviousPeriodsLocked && unmet[code]
      ? { blockingPeriod: { periodId: 'p-2025-07', fiscalYearId: 'y-2025', period: '2025-07' } }
      : {}),
  }));

const makePreview = (overrides: Partial<IPeriodLockPreview> = {}): IPeriodLockPreview => ({
  periodId: AUGUST,
  period: '2025-08',
  companyName: 'Hoàn Long',
  conditions: makeConditions(),
  areConditionsMet: true,
  unclassifiedCash: null,
  canOpenUnclassifiedCash: false,
  expiringReopen: null,
  unsettledAccounts: [],
  ...overrides,
});

interface ILockAnswer {
  status: number;
  body: { code: string; mentions?: string[] };
}

/** The backend of the dialog: the preview, and the lock that marks the period locked. */
const answerLock = (
  db: { periods: IAccountingPeriodListItem[] | null },
  preview: IPeriodLockPreview = makePreview(),
  refusal: ILockAnswer | null = null,
) => {
  const bodies: IPeriodLockInput[] = [];
  server.use(
    http.get('*/api/backend/accounting-periods/:id/lock-preview', () => HttpResponse.json(preview)),
    http.post('*/api/backend/accounting-periods/:id/lock', async ({ request, params }) => {
      bodies.push((await request.json()) as IPeriodLockInput);
      if (refusal) return HttpResponse.json(refusal.body, { status: refusal.status });
      const locked = (db.periods ?? []).find(({ id }) => id === params.id);
      const saved = {
        ...locked,
        status: ELockStatus.Locked,
        lockedByName: 'Trần Thị Hạnh',
        lockedAt: '2025-09-05T02:00:00.000Z',
        rights: NO_PERIOD_RIGHTS,
      };
      Object.assign(db, {
        periods: (db.periods ?? []).map((period) => (period.id === params.id ? saved : period)),
      });
      return HttpResponse.json(saved);
    }),
  );
  return bodies;
};

const august = async () => {
  const rows = within(await screen.findByRole('table')).getAllByRole('row');
  return rows[8] as HTMLElement;
};

/** The row of 08/2025, wherever the filter puts it. */
const augustRow = async () => (await screen.findByText('01/08/2025')).closest('tr') as HTMLElement;

const openLock = async (
  preview?: IPeriodLockPreview,
  refusal: ILockAnswer | null = null,
  route = ROUTE,
) => {
  const app = renderFiscalYearApp({
    routes,
    years: [makeFiscalYear()],
    route,
    periods: makePeriods(),
  });
  const bodies = answerLock(app.db, preview, refusal);
  await choosePeriodAction(await augustRow(), 'Khóa kỳ');
  const dialog = await screen.findByRole('dialog', { name: 'Khóa kỳ' });
  await within(dialog).findByText('1. Mọi kỳ trước đã khóa');
  return { ...app, bodies, dialog };
};

const pressLock = async (dialog: HTMLElement) =>
  userEvent.click(within(dialog).getByRole('button', { name: 'Khóa kỳ' }));

describe('Khóa kỳ (FIN-02 UC 4.4 luồng khóa; Figma 743:99905)', () => {
  beforeEach(() => {
    stubModalDialogs();
  });

  it('H03 asks the question of bước 4 with the six conditions numbered 1 to 6, all met', async () => {
    const { dialog } = await openLock();

    expect(within(dialog).getByText(QUESTION)).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Kỳ kế toán')).toHaveValue('08/2025');
    expect(within(dialog).getByLabelText('Thao tác')).toHaveValue('Khóa kỳ');
    const lines = within(dialog).getAllByRole('listitem');
    expect(lines.map((line) => line.textContent)).toEqual([
      '1. Mọi kỳ trước đã khóaĐạt',
      '2. Không còn bút toán nháp trong kỳĐạt',
      '3. Đối soát số dư vừa chạy không có dòng lệchĐạt',
      '4. Đã khai báo Kế toán trưởngĐạt',
      '5. Báo cáo ngoại lệ của kỳ đã được xác nhận đã xemĐạt',
      '6. Không có sự cố sửa dữ liệu chưa giải quyếtĐạt',
    ]);
    expect(within(dialog).getByRole('button', { name: 'Khóa kỳ' })).toBeEnabled();
    expect(within(dialog).getByRole('button', { name: 'Không' })).toBeInTheDocument();
  });

  it('H03 locks with no reason, says so, closes and selects the row', async () => {
    const { dialog, bodies } = await openLock();

    await pressLock(dialog);

    expect(await screen.findByText('Đã khóa kỳ 08/2025 của Hoàn Long')).toBeInTheDocument();
    expect(bodies).toEqual([{ reason: null }]);
    expect(screen.queryByRole('dialog', { name: 'Khóa kỳ' })).not.toBeInTheDocument();
    await waitFor(async () => expect(await august()).toHaveAttribute('aria-selected', 'true'));
    expect(within(await august()).getByText('Trần Thị Hạnh')).toBeInTheDocument();
    // "Tất cả" still holds the period locked: the filter stays.
    expect(screen.getByRole('combobox', { name: 'Trạng thái' })).toHaveTextContent('Tất cả');
  });

  it('H03 under "Đang mở", switches the filter to "Đã khóa" so the period locked stays in view', async () => {
    const { dialog } = await openLock(undefined, null, '/catalogs/fiscal-years/y-2025');

    await pressLock(dialog);

    await screen.findByText('Đã khóa kỳ 08/2025 của Hoàn Long');
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Trạng thái' })).toHaveTextContent('Đã khóa'),
    );
    await waitFor(async () => expect(await augustRow()).toHaveAttribute('aria-selected', 'true'));
    expect(within(await augustRow()).getByText('Trần Thị Hạnh')).toBeInTheDocument();
  });

  it('E08 sends the reason typed', async () => {
    const { dialog, bodies } = await openLock();

    await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Khóa sớm theo chỉ đạo');
    await pressLock(dialog);

    await screen.findByText('Đã khóa kỳ 08/2025 của Hoàn Long');
    expect(bodies).toEqual([{ reason: 'Khóa sớm theo chỉ đạo' }]);
  });

  it('E27 "Không" closes and changes nothing', async () => {
    const { dialog, bodies } = await openLock();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Không' }));

    expect(screen.queryByRole('dialog', { name: 'Khóa kỳ' })).not.toBeInTheDocument();
    expect(bodies).toEqual([]);
  });

  it('R05 shows every condition not met with its own sentence, and the button off', async () => {
    const { dialog } = await openLock(
      makePreview({
        areConditionsMet: false,
        companyName: 'Mindra',
        conditions: makeConditions({
          [EPeriodLockConditionCode.PreviousPeriodsLocked]: ['2025-08', '2025-07'],
          [EPeriodLockConditionCode.NoDraftEntries]: ['2025-08', '3'],
          [EPeriodLockConditionCode.ChiefAccountantNamed]: ['Mindra'],
        }),
      }),
    );

    const lines = within(dialog).getAllByRole('listitem');
    expect(lines[0]).toHaveTextContent(
      'Chưa khóa được kỳ 08/2025: kỳ 07/2025 còn đang mở. Hãy khóa các kỳ trước',
    );
    expect(lines[0]).toHaveTextContent('Chưa đạt');
    // Figma 752:24272: the way to the period still open, in its own year.
    expect(
      within(lines[0] as HTMLElement).getByRole('link', { name: 'Mở kỳ 07/2025' }),
    ).toHaveAttribute('href', '/catalogs/fiscal-years/y-2025?period=p-2025-07');
    expect(lines[1]).toHaveTextContent(
      'Kỳ 08/2025 còn 3 bút toán nháp. Hãy ghi sổ hoặc xóa các bút toán nháp rồi khóa kỳ',
    );
    expect(
      within(lines[1] as HTMLElement).getByRole('link', { name: 'Mở Sổ nhật ký chung' }),
    ).toHaveAttribute('href', `/ledger/journal/drafts?year=2025&period=${AUGUST}&status=DRAFT`);
    expect(lines[2]).toHaveTextContent('Đạt');
    // H45, E36, Figma 743:100922: the way to the company details, where the chief accountant is
    // named.
    expect(
      within(lines[3] as HTMLElement).getByRole('link', { name: 'Mở Khai báo pháp nhân' }),
    ).toHaveAttribute('href', `/system/companies/${hoanLongFixture.id}`);
    expect(lines[3]).toHaveTextContent(
      'Mindra chưa khai báo kế toán trưởng. Hãy nhờ quản trị viên tại Hoàn Long khai báo ở màn hình Khai báo pháp nhân rồi khóa kỳ',
    );
    expect(within(dialog).getByRole('button', { name: 'Khóa kỳ' })).toBeDisabled();
  });

  describe('the reconciliation and the data incidents (3d, 3h)', () => {
    const unmet = (code: EPeriodLockConditionCode, extra: Partial<IPeriodLockCondition>) =>
      makePreview({
        areConditionsMet: false,
        companyName: 'Mindra',
        conditions: makeConditions().map((condition) =>
          condition.code === code ? { ...condition, isMet: false, ...extra } : condition,
        ),
      });
    const lineOf = (dialog: HTMLElement, index: number) =>
      within(dialog).getAllByRole('listitem')[index] as HTMLElement;

    it('R36 3d: names the differences of the run, with the way to its result', async () => {
      const { dialog } = await openLock(
        unmet(EPeriodLockConditionCode.BalancesReconciled, {
          mentions: ['Mindra', '1'],
          reconciliation: { runId: 'run-1', isFinished: true, discrepancyCount: 1 },
        }),
      );

      const line = lineOf(dialog, 2);
      expect(line).toHaveTextContent(
        'Đối soát số dư của Mindra vừa chạy có 1 dòng lệch chưa xử lý. Hãy nhờ Kế toán trưởng xử lý các dòng lệch rồi khóa kỳ',
      );
      expect(within(line).getByRole('link', { name: 'Mở kết quả đối soát' })).toHaveAttribute(
        'href',
        '/ledger/reconciliation?run=run-1',
      );
      expect(within(dialog).getByRole('button', { name: 'Khóa kỳ' })).toBeDisabled();
    });

    it('R37 3d: a run that did not finish asks to press again later, with no link', async () => {
      const { dialog } = await openLock(
        unmet(EPeriodLockConditionCode.BalancesReconciled, {
          mentions: ['2025-08'],
          reconciliation: { runId: 'run-2', isFinished: false, discrepancyCount: 0 },
        }),
      );

      const line = lineOf(dialog, 2);
      expect(line).toHaveTextContent(
        'Đối soát số dư chưa chạy xong nên chưa khóa được kỳ 08/2025. Hãy bấm Khóa kỳ lại sau ít phút',
      );
      expect(within(line).queryByRole('link')).not.toBeInTheDocument();
    });

    it('R38, E38 3h: names the company with an unresolved data incident (Figma 1475:266463)', async () => {
      const { dialog } = await openLock(
        unmet(EPeriodLockConditionCode.NoOpenIncident, {
          mentions: ['Mindra'],
          openIncidents: [
            {
              id: 'inc-1',
              checkType: ELedgerCheckType.PeriodChecksum,
              period: { id: 'p-2025-07', startDate: '2025-07-01', endDate: '2025-07-31' },
              openedAt: '2025-09-01T01:00:00.000Z',
            },
          ],
        }),
      );

      expect(lineOf(dialog, 5)).toHaveTextContent(
        'Mindra đang có sự cố sửa dữ liệu chưa giải quyết. Hãy chờ Tổng giám đốc xác nhận kết luận rồi khóa kỳ',
      );
      // Figma 1475:266463; the incidents show on "Sổ Nhật ký chung" (pending BA).
      expect(
        within(lineOf(dialog, 5)).getByRole('link', { name: 'Mở sự cố sửa dữ liệu' }),
      ).toHaveAttribute('href', '/ledger/journal');
    });
  });

  it('H09 warns in yellow of the cash lines left unclassified, with the link, and still locks', async () => {
    const { dialog, bodies } = await openLock(
      makePreview({
        unclassifiedCash: { count: 2, total: 7_500_000 },
        canOpenUnclassifiedCash: true,
      }),
    );

    expect(
      within(dialog).getByText('Kỳ 08/2025 còn 2 dòng tiền Chưa phân loại, tổng 7.500.000 đ'),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        'Khóa kỳ thì không sửa được chỉ tiêu nữa. Hãy sửa chỉ tiêu trước khi khóa kỳ',
      ),
    ).toBeInTheDocument();
    const link = within(dialog).getByRole('link', {
      name: 'Mở danh sách dòng tiền Chưa phân loại',
    });
    expect(link).toHaveAttribute(
      'href',
      `/ledger/cash-flow?period=${AUGUST}&indicator=UNCLASSIFIED`,
    );
    // 4b: the link is on the line just below the warning box, not inside it.
    expect(within(dialog).getByRole('status')).not.toContainElement(link);

    await pressLock(dialog);

    await screen.findByText('Đã khóa kỳ 08/2025 của Hoàn Long');
    expect(bodies).toHaveLength(1);
  });

  it('E10 has no link for whoever may not view FIN-13', async () => {
    const { dialog } = await openLock(
      makePreview({ unclassifiedCash: { count: 2, total: 7_500_000 } }),
    );

    expect(
      within(dialog).queryByRole('link', { name: 'Mở danh sách dòng tiền Chưa phân loại' }),
    ).not.toBeInTheDocument();
  });

  it('H12, E28 warns of each account not settled, below 4b, and still locks', async () => {
    const { dialog, bodies } = await openLock(
      makePreview({
        unclassifiedCash: { count: 2, total: 7_500_000 },
        unsettledAccounts: [
          { accountId: 'a-5111', code: '5111', balance: 5_000_000 },
          { accountId: 'a-6427', code: '6427', balance: 4_000_000 },
        ],
      }),
    );

    const warnings = within(dialog)
      .getAllByRole('status')
      .map((box) => box.textContent ?? '');
    expect(warnings).toEqual([
      expect.stringContaining('dòng tiền Chưa phân loại') as string,
      'Tài khoản 5111 còn số dư 5.000.000 đ chưa kết chuyểnHãy kết chuyển trước khi khóa kỳ 08/2025',
      'Tài khoản 6427 còn số dư 4.000.000 đ chưa kết chuyểnHãy kết chuyển trước khi khóa kỳ 08/2025',
    ]);

    await pressLock(dialog);

    await screen.findByText('Đã khóa kỳ 08/2025 của Hoàn Long');
    expect(bodies).toHaveLength(1);
  });

  describe('a reopen request of the period before waits (4a; BA on issue #40)', () => {
    const expiring = { requestId: 'r-1', period: '2025-07' };
    // Figma 743:99905 splits the sentence of the spec: the first part as title, the rest below.
    const expiryTitle = 'Kỳ 07/2025 đang có đề nghị mở lại chờ Tổng giám đốc xác nhận';
    const expiryNote = 'Khóa kỳ 08/2025 sẽ làm đề nghị đó hết hiệu lực. Vẫn khóa?';

    it('H10 warns in yellow above 4b, and "Khóa kỳ" confirms it', async () => {
      const { dialog, bodies } = await openLock(
        makePreview({
          expiringReopen: expiring,
          unclassifiedCash: { count: 2, total: 7_500_000 },
        }),
      );

      const warnings = within(dialog)
        .getAllByRole('status')
        .map((box) => box.textContent ?? '');
      expect(warnings[0]).toBe(`${expiryTitle}${expiryNote}`);
      expect(within(dialog).getByText(expiryTitle)).toBeInTheDocument();
      expect(within(dialog).getByText(expiryNote)).toBeInTheDocument();
      expect(warnings.findIndex((text) => text.includes(expiryTitle))).toBeLessThan(
        warnings.findIndex((text) => text.includes('dòng tiền Chưa phân loại')),
      );
      expect(within(dialog).queryByRole('button', { name: 'Vẫn khóa' })).not.toBeInTheDocument();

      await pressLock(dialog);

      await screen.findByText('Đã khóa kỳ 08/2025 của Hoàn Long');
      expect(screen.queryAllByRole('dialog')).toHaveLength(0);
      expect(bodies).toEqual([{ reason: null, isExpiryConfirmed: true }]);
    });

    it('E23 "Không" closes the lock dialog and locks nothing', async () => {
      const { dialog, bodies } = await openLock(makePreview({ expiringReopen: expiring }));

      await userEvent.click(within(dialog).getByRole('button', { name: 'Không' }));

      expect(screen.queryByRole('dialog', { name: 'Khóa kỳ' })).not.toBeInTheDocument();
      expect(bodies).toEqual([]);
    });

    it('H10 reads the conditions again when the request came after the dialog opened', async () => {
      const app = renderFiscalYearApp({
        routes,
        years: [makeFiscalYear()],
        route: ROUTE,
        periods: makePeriods(),
      });
      const previews = [makePreview(), makePreview({ expiringReopen: expiring })];
      server.use(
        http.get('*/api/backend/accounting-periods/:id/lock-preview', () =>
          HttpResponse.json(previews.length > 1 ? previews.shift() : previews[0]),
        ),
        http.post('*/api/backend/accounting-periods/:id/lock', () =>
          HttpResponse.json(
            { code: EApiErrorCode.PeriodLockExpiresReopen, mentions: ['2025-07', '2025-08'] },
            { status: 409 },
          ),
        ),
      );
      expect(app.db.periods).not.toBeNull();
      await choosePeriodAction(await augustRow(), 'Khóa kỳ');
      const dialog = await screen.findByRole('dialog', { name: 'Khóa kỳ' });
      await within(dialog).findByText('1. Mọi kỳ trước đã khóa');

      await pressLock(dialog);

      expect(await within(dialog).findByText(expiryTitle)).toBeInTheDocument();
      expect(within(dialog).getByText(expiryNote)).toBeInTheDocument();
    });
  });

  it('E03 a second lock says the period is locked already', async () => {
    const { dialog } = await openLock(makePreview(), {
      status: 409,
      body: { code: EApiErrorCode.PeriodAlreadyLocked, mentions: ['2025-08'] },
    });

    await pressLock(dialog);

    expect(
      await within(dialog).findByText(
        'Kỳ 08/2025 đã khóa. Hãy tải lại trang để xem trạng thái mới',
      ),
    ).toBeInTheDocument();
  });

  it('R09 a failure mid-way closes the dialog and says nothing changed on the page', async () => {
    const { dialog } = await openLock(makePreview(), {
      status: 500,
      body: { code: EApiErrorCode.Internal },
    });

    await pressLock(dialog);

    // Figma 1475:266945: a red banner over the list, the dialog gone.
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Khóa kỳ không thành công, dữ liệu chưa thay đổi. Hãy thử lại',
    );
    expect(screen.queryByRole('dialog', { name: 'Khóa kỳ' })).not.toBeInTheDocument();
  });

  it('US-05 H49, E50 the failure leaves the page once the lock is done, and only then', async () => {
    const failed = 'Khóa kỳ không thành công, dữ liệu chưa thay đổi. Hãy thử lại';
    const { db, dialog } = await openLock(makePreview(), {
      status: 500,
      body: { code: EApiErrorCode.Internal },
    });
    await pressLock(dialog);
    await screen.findByText(failed);

    answerLock(db);
    await choosePeriodAction(await augustRow(), 'Khóa kỳ');
    const again = await screen.findByRole('dialog', { name: 'Khóa kỳ' });
    await within(again).findByText('1. Mọi kỳ trước đã khóa');
    expect(screen.getByText(failed)).toBeInTheDocument();
    await pressLock(again);

    await findToast('Đã khóa kỳ 08/2025 của Hoàn Long');
    expect(screen.queryByText(failed)).not.toBeInTheDocument();
  });

  it('US-05 R42 a company gone inactive meanwhile is named in the dialog (MSG-CHUNG-08)', async () => {
    const { dialog } = await openLock(makePreview(), {
      status: 403,
      body: { code: EApiErrorCode.CompanyInactive },
    });

    await pressLock(dialog);

    expect(
      await within(dialog).findByText(
        'Hoàn Long đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại',
      ),
    ).toBeInTheDocument();
  });

  it('US-05 R44 a reason the backend finds too long is told by its own sentence', async () => {
    const { dialog } = await openLock(makePreview(), {
      status: 400,
      body: { code: EApiErrorCode.PeriodLockReasonTooLong },
    });

    await pressLock(dialog);

    expect(
      await within(dialog).findByText('Lý do tối đa 1.000 ký tự. Hãy rút gọn'),
    ).toBeInTheDocument();
  });

  it('R25 cuts a pasted reason at 1.000 characters and says so', async () => {
    const { dialog } = await openLock();
    const box = within(dialog).getByLabelText('Lý do');

    await userEvent.click(box);
    await userEvent.paste('a'.repeat(1001));

    expect(box).toHaveValue('a'.repeat(1000));
    expect(
      within(dialog).getByText('Lý do tối đa 1.000 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại'),
    ).toBeInTheDocument();
  });

  describe('only the button locks (US-05; mục 2.3 dòng 8)', () => {
    const LOCKED = 'Đã khóa kỳ 08/2025 của Hoàn Long';

    it('US-05 H47 Enter as the dialog opens locks nothing; the button does', async () => {
      const { dialog, bodies } = await openLock();
      expect(focusAsOpened(dialog)).toBe(within(dialog).getByLabelText('Kỳ kế toán'));

      await userEvent.keyboard('{Enter}');
      // Typed after Enter: a lock Enter had sent would carry no reason.
      await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Bấm nút');
      expect(dialog).toBeInTheDocument();
      expect(bodies).toEqual([]);
      await pressLock(dialog);

      expect(await screen.findByText(LOCKED)).toBeInTheDocument();
      expect(bodies).toEqual([{ reason: 'Bấm nút' }]);
      expect(screen.queryByRole('dialog', { name: 'Khóa kỳ' })).not.toBeInTheDocument();
    });

    it('US-05 E45 Enter in "Lý do" starts a new line', async () => {
      const { dialog, bodies } = await openLock();
      const box = within(dialog).getByLabelText('Lý do');

      await userEvent.type(box, 'Dòng một{Enter}Dòng hai');

      expect(box).toHaveValue('Dòng một\nDòng hai');
      expect(dialog).toBeInTheDocument();
      expect(bodies).toEqual([]);
    });

    it('US-05 E47 Esc closes, and so does "Không" when it is opened again; nothing is sent', async () => {
      const { dialog, bodies } = await openLock();
      focusAsOpened(dialog);

      await userEvent.keyboard('{Escape}');
      expect(screen.queryByRole('dialog', { name: 'Khóa kỳ' })).not.toBeInTheDocument();

      await choosePeriodAction(await augustRow(), 'Khóa kỳ');
      const again = await screen.findByRole('dialog', { name: 'Khóa kỳ' });
      await userEvent.click(within(again).getByRole('button', { name: 'Không' }));
      expect(screen.queryByRole('dialog', { name: 'Khóa kỳ' })).not.toBeInTheDocument();
      expect(bodies).toEqual([]);
    });

    it('US-05 E48 Enter on the button reached by Tab is a press of it', async () => {
      const { dialog, bodies } = await openLock();
      focusAsOpened(dialog);

      // "Thao tác", "Lý do", "Không", then the button.
      await userEvent.tab();
      await userEvent.tab();
      await userEvent.tab();
      await userEvent.tab();
      expect(within(dialog).getByRole('button', { name: 'Khóa kỳ' })).toHaveFocus();
      await userEvent.keyboard('{Enter}');

      expect(await screen.findByText(LOCKED)).toBeInTheDocument();
      expect(bodies).toEqual([{ reason: null }]);
    });

    it('US-05 E49 with a condition not met, Enter locks nothing and the button stays off', async () => {
      const { dialog, bodies } = await openLock(
        makePreview({
          areConditionsMet: false,
          conditions: makeConditions({
            [EPeriodLockConditionCode.NoDraftEntries]: ['2025-08', '3'],
          }),
        }),
      );
      focusAsOpened(dialog);

      await userEvent.keyboard('{Enter}');
      await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Thử');

      expect(dialog).toBeInTheDocument();
      expect(within(dialog).getByRole('button', { name: 'Khóa kỳ' })).toBeDisabled();
      expect(bodies).toEqual([]);
    });
  });
});
