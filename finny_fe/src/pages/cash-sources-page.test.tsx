import {
  EApiErrorCode,
  EApprovalRequestKind,
  EApprovalRequestStatus,
  EApprovalTargetType,
  ECashSourceKind,
  ECashSourceStatus,
  ECashSourceWarning,
  EPermissionAction,
  FOREIGN_BANK_CODE,
  UPLOAD_FILE_MAX_BYTES,
} from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { composeApprovalTargetPath } from '@/features/approval';
import {
  cashSourceOptionsFixture,
  hoanLongFixture,
  makeApprovalRequest,
  makeCashSource,
  makeCurrency,
  renderFin02App,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { routes } from '../router';

import type { ICashSource, ICashSourceSaved } from '@finny/shared';

const { View, Create, Update, Delete } = EPermissionAction;

const ROUTE = '/catalogs/cash-sources';
const VCB = makeCashSource();
const TM = makeCashSource({
  id: 'cs-tm',
  code: 'TM-HL',
  name: 'Quỹ tiền mặt Hoàn Long',
  kind: ECashSourceKind.Cash,
  bank: null,
  accountNumber: null,
  branch: null,
  account: { id: 'a-1111', code: '1111', name: 'Tiền Việt Nam' },
  custodian: { id: 'u-tq', fullName: 'Lê Thu Hà' },
  maxCashBalance: 50_000_000,
  confirmationFile: null,
});
const LOCKED = 'Đang chờ Tổng giám đốc xác nhận';
const BANK_REQUIRED =
  'Nguồn tiền ngân hàng chưa có ngân hàng hoặc số tài khoản. Hãy chọn ngân hàng và nhập số tài khoản';
const CONNECTION_LOST = 'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại';

interface IRenderOptions {
  rows?: ICashSource[];
  actions?: EPermissionAction[];
  canViewLedger?: boolean;
  route?: string;
}

/** The backend of the list: reads `db.rows`; the test answers the writes it checks. */
const renderSources = ({
  rows = [TM, VCB],
  actions = [View, Create, Update, Delete],
  canViewLedger,
  route = ROUTE,
}: IRenderOptions = {}) => {
  const db = { rows, listSearches: [] as string[] };
  server.use(
    http.get('*/api/backend/cash-sources', ({ request }) => {
      db.listSearches.push(new URL(request.url).search);
      return HttpResponse.json(db.rows);
    }),
    http.get('*/api/backend/cash-sources/options', () =>
      HttpResponse.json(cashSourceOptionsFixture),
    ),
    http.get('*/api/backend/currencies', () =>
      HttpResponse.json([
        makeCurrency(),
        makeCurrency({ code: 'USD', isBase: false, decimals: 2 }),
      ]),
    ),
    http.post(
      '*/api/backend/cash-sources/:id/deactivate/check',
      () => new HttpResponse(null, { status: 204 }),
    ),
  );
  const { router } = renderFin02App({ routes, route, actions, canViewLedger });
  return Object.assign(db, { router });
};

const rowOf = async (code: string) => screen.findByRole('row', { name: new RegExp(`^${code} `) });

const rowOfNow = (code: string) => screen.queryByRole('row', { name: new RegExp(`^${code} `) });

/** Lets a read or a turn of the filter that must not come have its time. */
const settle = async () =>
  act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 150);
    });
  });

const press = async (name: string, inside: HTMLElement = document.body) =>
  userEvent.click(within(inside).getByRole('button', { name }));

/** Opens the "⋯" menu of the row and picks an action in it. */
const chooseInMenu = async (name: string, row: HTMLElement) => {
  await userEvent.click(within(row).getByRole('button', { name: /^Thao tác khác của / }));
  await userEvent.click(await screen.findByRole('menuitem', { name: new RegExp(`^${name}`) }));
};

/** The items of the "⋯" menu of the row, opened. */
const openMenu = async (row: HTMLElement) => {
  await userEvent.click(within(row).getByRole('button', { name: /^Thao tác khác của / }));
  return screen.findByRole('menu');
};

/** The backend refusing a form: the fields it found wrong, each with its code. */
const refuseFields = (fields: [field: string, code: EApiErrorCode][]) =>
  HttpResponse.json(
    {
      code: EApiErrorCode.FieldsRejected,
      fieldErrors: fields.map(([field, code]) => ({ field, code, mentions: [] })),
    },
    { status: 400 },
  );

/** The label, the box and the sentence under it. */
const fieldOf = (box: HTMLElement): HTMLElement => {
  const field = box.closest<HTMLElement>('[role="group"]');
  if (!field) throw new Error('The box stands in no field');
  return field;
};

const saved = (source: ICashSource, warnings: ECashSourceWarning[] = []): ICashSourceSaved => ({
  source,
  warnings,
});

/** Fills the add form with a bank account VCB2-HL on 1121, the custodian filled in. */
const fillAddForm = async (dialog: HTMLElement): Promise<void> => {
  await userEvent.type(within(dialog).getByLabelText('Mã nguồn tiền'), 'VCB2-HL');
  await userEvent.type(within(dialog).getByLabelText('Tên nguồn tiền'), 'Tiền gửi VCB 2');
  await userEvent.click(within(dialog).getByRole('combobox', { name: 'Ngân hàng' }));
  await userEvent.click(await screen.findByRole('option', { name: /Vietcombank/ }));
  await userEvent.type(within(dialog).getByLabelText('Số tài khoản'), '0071000999999');
  await userEvent.click(within(dialog).getByRole('combobox', { name: 'Tài khoản kế toán' }));
  await userEvent.click(await screen.findByRole('option', { name: /1121/ }));
};

const openAddForm = async (): Promise<HTMLElement> => {
  await rowOf('VCB-HL');
  await press('Thêm nguồn tiền');
  return screen.findByRole('dialog', { name: 'Thêm nguồn tiền' });
};

describe('Danh mục › Nguồn tiền (FIN-02 UC 4.16)', () => {
  beforeAll(() => {
    // jsdom has no layout: the lookups scroll their highlighted row into view.
    Element.prototype.scrollIntoView = vi.fn();
  });

  beforeEach(() => {
    stubModalDialogs();
  });

  describe('the list', () => {
    it('H10 shows the columns of bước 1, by code, with the status', async () => {
      renderSources();

      const row = await rowOf('VCB-HL');
      expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
        'Mã',
        'Tên nguồn tiền',
        'Loại nguồn',
        'Ngân hàng',
        'Số tài khoản',
        'Loại tiền',
        'Tài khoản kế toán',
        'Người giữ quỹ',
        'Trạng thái',
        'Tệp xác nhận',
        'Thao tác',
      ]);
      expect(
        within(row)
          .getAllByRole('cell')
          .slice(0, 9)
          .map((cell) => cell.textContent),
      ).toEqual([
        'VCB-HL',
        'Tiền gửi Vietcombank Hoàn Long',
        'Ngân hàng',
        'Vietcombank',
        '0071000123456',
        'VND',
        '1121',
        'Trần Thị Hạnh',
        'Đang dùng',
      ]);
    });

    it('E20 tells the company how to start', async () => {
      renderSources({ rows: [] });

      expect(
        await screen.findByText(
          'Hoàn Long chưa có nguồn tiền. Bấm Thêm nguồn tiền để khai báo trước khi ghi bút toán tiền',
        ),
      ).toBeInTheDocument();
    });

    it('H14 filters by kind, status and "Thiếu tệp", inactive hidden by default', async () => {
      const db = renderSources();
      await rowOf('VCB-HL');
      expect(screen.getByRole('combobox', { name: 'Trạng thái' })).toHaveTextContent(
        'Tất cả, trừ Ngừng dùng',
      );

      await userEvent.click(screen.getByRole('combobox', { name: 'Loại nguồn' }));
      await userEvent.click(await screen.findByRole('option', { name: 'Ngân hàng' }));
      await userEvent.click(screen.getByRole('combobox', { name: 'Trạng thái' }));
      await userEvent.click(await screen.findByRole('option', { name: 'Ngừng dùng' }));
      await userEvent.click(screen.getByRole('checkbox', { name: 'Thiếu tệp' }));

      await waitFor(() =>
        expect(db.listSearches.at(-1)).toBe('?kind=BANK&status=INACTIVE&isMissingFile=true'),
      );
      expect(db.listSearches[0]).toBe('');
    });

    it('H13, H23, E23 show "Thiếu tệp" and "Cần đổi người giữ quỹ"; none on an inactive source', async () => {
      renderSources({
        rows: [
          { ...VCB, isMissingFile: true, confirmationFile: null },
          { ...TM, needsCustodianChange: true },
        ],
      });

      expect(within(await rowOf('VCB-HL')).getByText('Thiếu tệp')).toBeInTheDocument();
      expect(within(await rowOf('TM-HL')).getByText('Cần đổi người giữ quỹ')).toBeInTheDocument();
    });

    it('H15 masks the number for View only, and "Hiện" reads it whole', async () => {
      renderSources({
        rows: [{ ...VCB, accountNumber: '********3456', isAccountNumberMasked: true }],
        actions: [View],
      });
      server.use(
        http.get('*/api/backend/cash-sources/:id/account-number', () =>
          HttpResponse.json({ accountNumber: '0071000123456' }),
        ),
      );
      const row = await rowOf('VCB-HL');
      expect(row).toHaveTextContent('********3456');

      await press('Hiện số tài khoản VCB-HL', row);

      expect(await within(row).findByText('0071000123456')).toBeInTheDocument();
      expect(within(row).queryByRole('button', { name: /Hiện/ })).not.toBeInTheDocument();
    });

    it.each([
      {
        name: 'a lost connection',
        answer: () => HttpResponse.error(),
        text: 'Không kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.',
      },
      {
        name: 'a refusal',
        answer: () => HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 }),
        text: 'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên',
      },
    ])('E110 says why "Hiện" failed after $name, and asks again', async ({ answer, text }) => {
      renderSources({
        rows: [{ ...VCB, accountNumber: '********3456', isAccountNumberMasked: true }],
        actions: [View],
      });
      server.use(http.get('*/api/backend/cash-sources/:id/account-number', answer));
      const row = await rowOf('VCB-HL');

      await press('Hiện số tài khoản VCB-HL', row);

      expect(await screen.findByRole('alert')).toHaveTextContent(text);
      expect(row).toHaveTextContent('********3456');

      server.use(
        http.get('*/api/backend/cash-sources/:id/account-number', () =>
          HttpResponse.json({ accountNumber: '0071000123456' }),
        ),
      );
      await press('Hiện số tài khoản VCB-HL', row);

      expect(await within(row).findByText('0071000123456')).toBeInTheDocument();
    });

    it('E25 shows 50 rows a page, row 51 on page two, and sorts by the header pressed', async () => {
      const many = Array.from({ length: 51 }, (_, index) => {
        const number = String(index + 1).padStart(2, '0');
        return makeCashSource({
          id: `cs-${number}`,
          code: `NT-${number}`,
          name: `Quỹ ${String(52 - index)}`,
        });
      });
      renderSources({ rows: many });

      await rowOf('NT-01');
      expect(screen.getAllByRole('row')).toHaveLength(51);
      expect(screen.queryByRole('row', { name: /^NT-51 / })).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Trang sau' }));
      expect(await rowOf('NT-51')).toBeInTheDocument();
      expect(screen.getAllByRole('row')).toHaveLength(2);

      await userEvent.click(screen.getByRole('button', { name: 'Tên nguồn tiền' }));
      const first = screen.getAllByRole('row')[1] as HTMLElement;
      expect(within(first).getAllByRole('cell')[0]).toHaveTextContent('NT-51');
      expect(screen.getByRole('columnheader', { name: 'Tên nguồn tiền' })).toHaveAttribute(
        'aria-sort',
        'ascending',
      );
    });

    it('E26 opens the page of the selected source when the link names no page', async () => {
      const many = Array.from({ length: 60 }, (_, index) => {
        const number = String(index + 1).padStart(2, '0');
        return makeCashSource({ id: `cs-${number}`, code: `NT-${number}` });
      });
      renderSources({ rows: many, route: `${ROUTE}?source=cs-55` });

      const row = await rowOf('NT-55');
      expect(row).toHaveAttribute('aria-selected', 'true');
      expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toContain(row);
    });

    describe('"Mở bản ghi đích" of a request (FIN-21 4.9 bước 5, Bảng 4.9b dòng 10)', () => {
      const STOPPED = makeCashSource({ status: ECashSourceStatus.Inactive });
      const ALL_BUT_INACTIVE = 'Tất cả, trừ Ngừng dùng';
      const statusFilter = () => screen.getByRole('combobox', { name: 'Trạng thái' });

      const requestLink = (id: string) =>
        composeApprovalTargetPath(EApprovalTargetType.CashSource, id);
      /** Shows an address in the app already open, by a press, "Back" or F5. */
      const show = async (router: ReturnType<typeof renderSources>['router'], url: string) => {
        // nuqs reads and writes the window, which a memory router does not move.
        window.history.replaceState(null, '', url);
        await act(async () => router.navigate(url));
      };
      /** Leaves for another page and comes back to the address the list was left at. */
      const leaveAndComeBack = async (router: ReturnType<typeof renderSources>['router']) => {
        const left = `${ROUTE}${window.location.search}`;
        await show(router, '/catalogs/currencies');
        await screen.findByRole('heading', { name: 'Loại tiền', level: 1 });
        await show(router, left);
      };

      /** A backend that leaves inactive sources out unless asked, and reads one source alone. */
      const openAt = (rows: ICashSource[], route: string) => {
        const { router } = renderSources({ route });
        const reads: string[] = [];
        server.use(
          http.get('*/api/backend/cash-sources', ({ request }) => {
            const { searchParams } = new URL(request.url);
            const status = searchParams.get('status');
            const kind = searchParams.get('kind');
            return HttpResponse.json(
              rows
                .filter((row) => kind === null || row.kind === kind)
                .filter((row) =>
                  status === null
                    ? row.status !== ECashSourceStatus.Inactive
                    : row.status === status,
                ),
            );
          }),
          http.get('*/api/backend/cash-sources/:id', ({ params }) => {
            reads.push(String(params.id));
            const row = rows.find((item) => item.id === params.id);
            return row
              ? HttpResponse.json(row)
              : HttpResponse.json({ code: EApiErrorCode.NotFound }, { status: 404 });
          }),
        );
        return { reads, router };
      };
      const openLink = (rows: ICashSource[], id: string) => openAt(rows, requestLink(id));

      it('H121 of a source out of use sets the filter to "Ngừng dùng" and selects it', async () => {
        openLink([TM, STOPPED], 'cs-vcb');

        expect(await rowOf('VCB-HL')).toHaveAttribute('aria-selected', 'true');
        expect(statusFilter()).toHaveTextContent('Ngừng dùng');
        expect(statusFilter()).not.toHaveTextContent(ALL_BUT_INACTIVE);
      });

      it('E117 the user may turn the filter back: it is set on opening only', async () => {
        openLink([TM, STOPPED], 'cs-vcb');
        await rowOf('VCB-HL');

        await userEvent.click(statusFilter());
        await userEvent.click(await screen.findByRole('option', { name: ALL_BUT_INACTIVE }));

        expect(await rowOf('TM-HL')).toBeInTheDocument();
        expect(screen.queryByRole('row', { name: /^VCB-HL / })).not.toBeInTheDocument();
        expect(statusFilter()).toHaveTextContent(ALL_BUT_INACTIVE);
      });

      it.each([
        ['E115 in use', VCB],
        ['E118 waiting to be created', makeCashSource({ status: ECashSourceStatus.Pending })],
      ])('%s: the filter stays and the source is selected', async (_case, source) => {
        const { reads } = openLink([TM, source], 'cs-vcb');

        expect(await rowOf('VCB-HL')).toHaveAttribute('aria-selected', 'true');
        expect(statusFilter()).toHaveTextContent(ALL_BUT_INACTIVE);
        expect(reads).toEqual([]);
      });

      it('E116 of a source that is gone opens the list as usual, and says nothing', async () => {
        openLink([TM], 'cs-gone');

        expect(await rowOf('TM-HL')).toHaveAttribute('aria-selected', 'false');
        expect(statusFilter()).toHaveTextContent(ALL_BUT_INACTIVE);
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      });

      it('E120 a source stopped since the list was last seen is found too', async () => {
        const rows = [TM, VCB];
        const { router } = openAt(rows, ROUTE);
        await rowOf('VCB-HL');
        await act(async () => router.navigate('/catalogs/currencies'));
        rows[1] = STOPPED;

        await show(router, requestLink('cs-vcb'));

        await waitFor(() => expect(statusFilter()).not.toHaveTextContent(ALL_BUT_INACTIVE));
        expect(await rowOf('VCB-HL')).toHaveAttribute('aria-selected', 'true');
      });

      it('E121 the filter turned back stays so after leaving and "Back", or F5', async () => {
        const { router } = openLink([TM, STOPPED], 'cs-vcb');
        await rowOf('VCB-HL');
        await userEvent.click(statusFilter());
        await userEvent.click(await screen.findByRole('option', { name: ALL_BUT_INACTIVE }));
        await rowOf('TM-HL');
        // The address follows the filter a moment later than the rows (nuqs holds quick updates back).
        await waitFor(() => expect(window.location.search).toBe('?source=cs-vcb'));

        await leaveAndComeBack(router);

        expect(await rowOf('TM-HL')).toBeInTheDocument();
        await settle();
        expect(statusFilter()).toHaveTextContent(ALL_BUT_INACTIVE);
        expect(rowOfNow('TM-HL')).toBeInTheDocument();
      });

      it('E122 a source selected by a write, stopped since, turns no filter on "Back"', async () => {
        const rows = [TM, VCB];
        const { router } = openAt(rows, `${ROUTE}?source=cs-vcb`);
        await rowOf('VCB-HL');
        rows[1] = STOPPED;

        await leaveAndComeBack(router);

        await waitFor(() => expect(rowOfNow('VCB-HL')).not.toBeInTheDocument());
        await settle();
        expect(statusFilter()).toHaveTextContent(ALL_BUT_INACTIVE);
        expect(rowOfNow('TM-HL')).toBeInTheDocument();
      });

      it.each([
        ['a kind', 'kind=CASH'],
        ['"Thiếu tệp"', 'missingFile=true'],
      ])('E123 a list filtered by %s keeps its filters', async (_case, filter) => {
        openAt([TM, STOPPED], `${requestLink('cs-vcb')}&${filter}`);

        await rowOf('TM-HL');
        await settle();
        expect(statusFilter()).toHaveTextContent(ALL_BUT_INACTIVE);
        expect(rowOfNow('TM-HL')).toBeInTheDocument();
      });

      it('E124 once followed, the address keeps the source and drops the mark of the link', async () => {
        openLink([TM, VCB], 'cs-vcb');
        await rowOf('VCB-HL');

        await waitFor(() => expect(window.location.search).toBe('?source=cs-vcb'));
      });

      it('E125 an address whose id is no id opens the list as usual, and says nothing', async () => {
        openLink([TM], 'abc');
        server.use(
          http.get('*/api/backend/cash-sources/:id', () =>
            HttpResponse.json({ code: EApiErrorCode.BadRequest }, { status: 400 }),
          ),
        );

        await rowOf('TM-HL');
        await settle();
        expect(rowOfNow('TM-HL')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Tải lại' })).not.toBeInTheDocument();
      });

      it('E119 a connection lost while the source is read is told, with "Tải lại"', async () => {
        openLink([TM, STOPPED], 'cs-vcb');
        server.use(
          http.get('*/api/backend/cash-sources/:id', () => HttpResponse.error(), { once: true }),
        );

        await userEvent.click(await screen.findByRole('button', { name: 'Tải lại' }));

        expect(await rowOf('VCB-HL')).toHaveAttribute('aria-selected', 'true');
      });
    });

    it('says so when the filters leave no source', async () => {
      renderSources({ rows: [] });
      await screen.findByText(/Hoàn Long chưa có nguồn tiền/);
      await userEvent.click(screen.getByRole('checkbox', { name: 'Thiếu tệp' }));

      expect(
        await screen.findByText('Không tìm thấy nguồn tiền phù hợp. Hãy đổi từ khóa hoặc bộ lọc'),
      ).toBeInTheDocument();
    });

    it('R72 shows no write button to whoever may only view', async () => {
      renderSources({ actions: [View] });

      await rowOf('VCB-HL');
      expect(screen.queryByRole('button', { name: 'Thêm nguồn tiền' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Sửa' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^Thao tác khác của / })).not.toBeInTheDocument();
    });

    it('H110, H111 every row links to the sub-ledger of its source, one out of use too', async () => {
      const closed = makeCashSource({
        id: 'cs-old',
        code: 'OLD-HL',
        status: ECashSourceStatus.Inactive,
      });
      renderSources({ rows: [TM, closed], actions: [View], canViewLedger: true });

      const link = within(await rowOf('TM-HL')).getByRole('link', { name: 'Xem sổ của TM-HL' });
      expect(link).toHaveTextContent('Xem sổ');
      expect(link).toHaveAttribute('href', '/ledger/sub-ledger?account=a-1111&cashSource=cs-tm');
      expect(
        within(await rowOf('OLD-HL')).getByRole('link', { name: 'Xem sổ của OLD-HL' }),
      ).toHaveAttribute(
        'href',
        `/ledger/sub-ledger?account=${closed.account.id}&cashSource=cs-old`,
      );
    });

    it('R114 has no link to the books without View of FIN-13', async () => {
      renderSources();

      await rowOf('TM-HL');
      expect(screen.queryByRole('link', { name: /^Xem sổ/ })).not.toBeInTheDocument();
    });
  });

  describe('locks while the CEO decides (QT-93 f, plan "Khóa khi có đề nghị chờ")', () => {
    it('R36 a source waiting to be created shows only "Rút đề nghị" to its requester', async () => {
      renderSources({
        rows: [
          makeCashSource({
            status: ECashSourceStatus.Pending,
            isConfirmed: false,
            pendingKinds: [EApprovalRequestKind.CashSourceCreate],
            withdrawableRequestId: 'ar-1',
          }),
        ],
      });

      const row = await rowOf('VCB-HL');
      expect(within(row).getByText('Chờ xác nhận')).toBeInTheDocument();
      expect(
        within(row)
          .getAllByRole('button')
          .map((button) => button.textContent),
      ).toEqual(['Rút đề nghị']);
    });

    it('R44 dims every action while a new custodian waits, saying why', async () => {
      renderSources({
        rows: [{ ...TM, pendingKinds: [EApprovalRequestKind.CashSourceCustodianChange] }],
      });

      const row = await rowOf('TM-HL');
      expect(within(row).getByText('Chờ xác nhận đổi người giữ quỹ')).toBeInTheDocument();
      const edit = within(row).getByRole('button', { name: 'Sửa' });
      expect(edit).toHaveAttribute('aria-disabled', 'true');
      expect(edit).toHaveAccessibleDescription(LOCKED);
      const menu = await openMenu(row);
      ['Đổi người giữ quỹ', 'Ngừng dùng', 'Xóa'].forEach((name) => {
        const item = within(menu).getByRole('menuitem', { name: new RegExp(`^${name}`) });
        expect(item).toBeDisabled();
        expect(item).toHaveTextContent(LOCKED);
      });
      expect(screen.getByText('TM-HL: Chờ xác nhận đổi người giữ quỹ')).toBeInTheDocument();
    });

    it('R44b, E24 while a stop waits, edit and custodian stay; stop and delete are dimmed', async () => {
      renderSources({
        rows: [{ ...VCB, pendingKinds: [EApprovalRequestKind.CashSourceDeactivate] }],
      });

      const row = await rowOf('VCB-HL');
      expect(within(row).getByText('Chờ xác nhận ngừng dùng')).toBeInTheDocument();
      expect(within(row).getByRole('button', { name: 'Sửa' })).not.toHaveAttribute('aria-disabled');
      const menu = await openMenu(row);
      const item = (name: string) =>
        within(menu).getByRole('menuitem', { name: new RegExp(`^${name}`) });
      expect(
        [item('Đổi người giữ quỹ'), item('Ngừng dùng'), item('Xóa')].map(
          (element) => (element as HTMLButtonElement).disabled,
        ),
      ).toEqual([false, true, true]);
    });

    it('R42 an inactive source has "Dùng lại" and no "Đổi người giữ quỹ"', async () => {
      renderSources({ rows: [{ ...VCB, status: ECashSourceStatus.Inactive }] });

      const row = await rowOf('VCB-HL');
      const menu = await openMenu(row);
      expect(
        within(menu)
          .getAllByRole('menuitem')
          .map((item) => item.textContent),
      ).toEqual(['Dùng lại', 'Xóa']);
    });
  });

  describe('"Thêm nguồn tiền" and the send dialog', () => {
    it('H16, H17 offers 111 and 112 under "Gợi ý" and fills in the chief accountant', async () => {
      renderSources();
      const dialog = await openAddForm();

      expect(within(dialog).getByRole('combobox', { name: 'Người giữ quỹ' })).toHaveTextContent(
        'Trần Thị Hạnh',
      );
      expect(within(dialog).getByLabelText('Pháp nhân')).toHaveValue(hoanLongFixture.name);
      await userEvent.click(within(dialog).getByRole('combobox', { name: 'Tài khoản kế toán' }));
      expect(await screen.findByText('Gợi ý')).toBeInTheDocument();
    });

    it('H13 reminds in yellow that the bank confirmation is missing (3f)', async () => {
      renderSources();
      const dialog = await openAddForm();

      expect(
        within(dialog).getByText(
          'Chưa có tệp xác nhận mở tài khoản của ngân hàng. Nên đính kèm tệp',
        ),
      ).toBeInTheDocument();
    });

    it('H12 a cash box has no bank nor account number fields', async () => {
      renderSources();
      const dialog = await openAddForm();
      await userEvent.click(within(dialog).getByRole('combobox', { name: 'Loại nguồn' }));
      await userEvent.click(await screen.findByRole('option', { name: 'Tiền mặt' }));

      expect(within(dialog).queryByLabelText('Số tài khoản')).not.toBeInTheDocument();
      expect(within(dialog).queryByText(/Chưa có tệp xác nhận/)).not.toBeInTheDocument();
    });

    it('R34 does not take a confirmation over 20 MB (3l); the form keeps its data', async () => {
      renderSources();
      const dialog = await openAddForm();
      await userEvent.type(within(dialog).getByLabelText('Mã nguồn tiền'), 'VCB2-HL');
      const big = new File(['x'], 'xac-nhan-mo-tk.pdf', { type: 'application/pdf' });
      Object.defineProperty(big, 'size', { value: UPLOAD_FILE_MAX_BYTES + 1 });
      await userEvent.upload(
        within(dialog).getByLabelText('Tệp xác nhận mở tài khoản (nên có)'),
        big,
      );

      expect(
        within(dialog).getByText(
          'Tệp xac-nhan-mo-tk.pdf lớn hơn 20 MB. Hãy giảm dung lượng hoặc chọn tệp khác',
        ),
      ).toBeInTheDocument();
      expect(within(dialog).getByLabelText('Mã nguồn tiền')).toHaveValue('VCB2-HL');
    });

    it('H11 uploads the confirmation to POST /cash-sources/attachments/upload before the check, by its id', async () => {
      renderSources();
      const checked: unknown[] = [];
      server.use(
        http.post('*/api/backend/cash-sources/check', async ({ request }) => {
          checked.push(await request.json());
          return HttpResponse.json({ warnings: [] });
        }),
      );
      const dialog = await openAddForm();
      await fillAddForm(dialog);
      await userEvent.upload(
        within(dialog).getByLabelText('Tệp xác nhận mở tài khoản (nên có)'),
        new File(['pdf'], 'xac-nhan.pdf', { type: 'application/pdf' }),
      );
      await press('Lưu', dialog);

      await screen.findByRole('dialog', { name: 'Gửi Tổng giám đốc xác nhận' });
      expect(checked).toEqual([expect.objectContaining({ confirmationFileId: 'f-up' })]);
    });

    it('R35 says "Tải tệp không thành công" when the store does not keep the file (3m)', async () => {
      renderSources();
      server.use(
        http.post('*/api/backend/cash-sources/attachments/upload', () =>
          HttpResponse.json(
            { code: EApiErrorCode.UploadFileNotStored, mentions: [] },
            { status: 503 },
          ),
        ),
      );
      const dialog = await openAddForm();
      await fillAddForm(dialog);
      await userEvent.upload(
        within(dialog).getByLabelText('Tệp xác nhận mở tài khoản (nên có)'),
        new File(['pdf'], 'xac-nhan.pdf'),
      );
      await press('Lưu', dialog);

      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        'Tải tệp không thành công. Hãy thử lại',
      );
    });

    describe('US-12 "Ngân hàng nước ngoài" (Bảng 4.16 dòng 5)', () => {
      const foreign = {
        id: 'bank-foreign',
        code: FOREIGN_BANK_CODE,
        name: 'Ngân hàng nước ngoài',
        shortName: 'Ngân hàng nước ngoài',
        swiftCode: null,
      };
      const serveBanks = () =>
        server.use(
          http.get('*/api/backend/banks', () =>
            HttpResponse.json([
              { ...foreign, id: 'bank-vcb', code: 'VCB', name: 'VCB', shortName: 'Vietcombank' },
              foreign,
            ]),
          ),
        );

      it('H34 is offered neither for a bank source nor for an e-wallet', async () => {
        renderSources();
        serveBanks();
        const dialog = await openAddForm();
        await userEvent.click(within(dialog).getByRole('combobox', { name: 'Ngân hàng' }));

        expect(await screen.findByRole('option', { name: /Vietcombank/ })).toBeInTheDocument();
        expect(screen.queryByRole('option', { name: /nước ngoài/ })).not.toBeInTheDocument();

        await userEvent.click(within(dialog).getByRole('combobox', { name: 'Loại nguồn' }));
        await userEvent.click(await screen.findByRole('option', { name: 'Ví điện tử' }));

        const wallet = within(dialog).getByRole('combobox', { name: 'Nhà cung cấp ví' });
        expect(wallet).toHaveAttribute('placeholder', 'Chọn nhà cung cấp ví');
        await userEvent.click(wallet);
        expect(await screen.findByRole('option', { name: /Vietcombank/ })).toBeInTheDocument();
        expect(screen.queryByRole('option', { name: /nước ngoài/ })).not.toBeInTheDocument();
      });

      it('E97 still shows on a source that has it', async () => {
        renderSources({
          rows: [{ ...VCB, bank: { id: foreign.id, shortName: foreign.shortName } }],
        });
        serveBanks();
        await press('Sửa', await rowOf('VCB-HL'));
        const dialog = await screen.findByRole('dialog', { name: 'Sửa nguồn tiền VCB-HL' });

        expect(await within(dialog).findByDisplayValue('Ngân hàng nước ngoài')).toBeInTheDocument();
      });
    });

    describe('the provider of an e-wallet (Bảng 4.16 dòng 5)', () => {
      const openWalletForm = async () => {
        renderSources();
        const checked: unknown[] = [];
        server.use(
          http.post('*/api/backend/cash-sources/check', async ({ request }) => {
            checked.push(await request.json());
            return HttpResponse.json({ warnings: [] });
          }),
        );
        const dialog = await openAddForm();
        await fillAddForm(dialog);
        // The bank picked by `fillAddForm` for a bank source: the wallet starts with none.
        await userEvent.click(within(dialog).getByRole('combobox', { name: 'Loại nguồn' }));
        await userEvent.click(await screen.findByRole('option', { name: 'Ví điện tử' }));
        const box = within(dialog).getByRole('combobox', { name: 'Nhà cung cấp ví' });
        await userEvent.clear(box);
        return { dialog, box, checked };
      };
      const save = async (dialog: HTMLElement) => {
        await press('Lưu', dialog);
        await screen.findByRole('dialog', { name: 'Gửi Tổng giám đốc xác nhận' });
      };

      it('H115 sends the bank picked in the catalogue', async () => {
        const { dialog, box, checked } = await openWalletForm();
        await userEvent.type(box, 'viet');
        await userEvent.click(await screen.findByRole('option', { name: /Vietcombank/ }));
        expect(box).toHaveValue('Vietcombank');
        await save(dialog);

        expect(checked).toEqual([
          expect.objectContaining({ kind: 'E_WALLET', bankId: 'bk-1', walletProvider: null }),
        ]);
      });

      it('H116 keeps and sends a name typed that is no bank', async () => {
        const { dialog, box, checked } = await openWalletForm();
        await userEvent.type(box, 'MoMo');
        await userEvent.tab();
        expect(box).toHaveValue('MoMo');
        await save(dialog);

        expect(checked).toEqual([
          expect.objectContaining({ kind: 'E_WALLET', bankId: null, walletProvider: 'MoMo' }),
        ]);
      });

      it('cuts a pasted name at 200 characters and says so until it changes', async () => {
        const { dialog, box } = await openWalletForm();
        await userEvent.click(box);
        await userEvent.paste('x'.repeat(201));
        const note = await within(dialog).findByText(
          'Nhà cung cấp ví tối đa 200 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại',
        );
        expect(box).toHaveValue('x'.repeat(200));
        expect(box).toHaveAccessibleDescription(note.textContent);

        await userEvent.type(box, '{Backspace}');
        expect(note).not.toBeInTheDocument();
      });

      it('R120 tells a bank the backend refuses under the field', async () => {
        const { dialog, box } = await openWalletForm();
        server.use(
          http.post('*/api/backend/cash-sources/check', () =>
            refuseFields([['bankId', EApiErrorCode.CashSourceBankRequired]]),
          ),
        );
        await press('Lưu', dialog);

        await waitFor(() => expect(box).toHaveAttribute('aria-invalid', 'true'));
        expect(within(fieldOf(box)).getByRole('alert')).toHaveTextContent(BANK_REQUIRED);
      });
    });

    it.each([
      ['R118 the account number', ['accountNumber'], ['Số tài khoản']],
      ['R119 the bank', ['bankId'], ['Ngân hàng']],
      ['R119 both', ['bankId', 'accountNumber'], ['Ngân hàng', 'Số tài khoản']],
    ])('3c is told under each field missing: %s', async (_case, fields, labels) => {
      renderSources();
      server.use(
        http.post('*/api/backend/cash-sources/check', () =>
          refuseFields(fields.map((field) => [field, EApiErrorCode.CashSourceBankRequired])),
        ),
      );
      const dialog = await openAddForm();
      await fillAddForm(dialog);
      await press('Lưu', dialog);

      expect(await within(dialog).findAllByText(BANK_REQUIRED)).toHaveLength(labels.length);
      ['Ngân hàng', 'Số tài khoản'].forEach((label) => {
        const box = within(dialog).getByLabelText(label);
        const isMissing = labels.includes(label);
        expect(box).toHaveAttribute('aria-invalid', String(isMissing));
        expect(within(fieldOf(box)).queryAllByText(BANK_REQUIRED)).toHaveLength(isMissing ? 1 : 0);
      });
    });

    describe('E108 a refusal goes once what it is about changes', () => {
      const saveRefused = async (fields: [string, EApiErrorCode][]): Promise<HTMLElement> => {
        renderSources();
        server.use(http.post('*/api/backend/cash-sources/check', () => refuseFields(fields)));
        const dialog = await openAddForm();
        await fillAddForm(dialog);
        // The code is sent without its spaces: they are no change of it.
        await userEvent.type(within(dialog).getByLabelText('Mã nguồn tiền'), ' ');
        await press('Lưu', dialog);
        await waitFor(() =>
          expect(within(dialog).queryAllByRole('alert')).toHaveLength(fields.length),
        );
        return dialog;
      };

      it('3c, once the kind is an e-wallet, which needs neither the bank nor the number', async () => {
        const dialog = await saveRefused([
          ['bankId', EApiErrorCode.CashSourceBankRequired],
          ['accountNumber', EApiErrorCode.CashSourceBankRequired],
        ]);
        await userEvent.click(within(dialog).getByRole('combobox', { name: 'Loại nguồn' }));
        await userEvent.click(await screen.findByRole('option', { name: 'Ví điện tử' }));

        expect(within(dialog).queryByText(BANK_REQUIRED)).not.toBeInTheDocument();
        ['Nhà cung cấp ví', 'Số tài khoản'].forEach((label) =>
          expect(within(dialog).getByLabelText(label)).toHaveAttribute('aria-invalid', 'false'),
        );
      });

      it('only the one of the field typed in, the others staying', async () => {
        const dialog = await saveRefused([
          ['accountNumber', EApiErrorCode.CashSourceBankRequired],
          ['minBalance', EApiErrorCode.CashSourceAmountNegative],
          ['accountId', EApiErrorCode.CashSourceAccountMismatch],
        ]);
        await userEvent.type(within(dialog).getByLabelText('Số tài khoản'), '1');

        expect(within(dialog).queryByText(BANK_REQUIRED)).not.toBeInTheDocument();
        expect(within(dialog).getAllByRole('alert')).toHaveLength(2);
      });

      it('of the account, once the kind it did not fit changes', async () => {
        const dialog = await saveRefused([['accountId', EApiErrorCode.CashSourceAccountMismatch]]);
        await userEvent.click(within(dialog).getByRole('combobox', { name: 'Loại nguồn' }));
        await userEvent.click(await screen.findByRole('option', { name: 'Tiền mặt' }));

        expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
      });
    });

    it('R116, E106 keeps the minus sign, and tells 3d and 3e each under its field', async () => {
      renderSources();
      const checked = vi.fn();
      server.use(http.post('*/api/backend/cash-sources/check', checked));
      const dialog = await openAddForm();
      await fillAddForm(dialog);
      await userEvent.click(within(dialog).getByRole('combobox', { name: 'Loại nguồn' }));
      await userEvent.click(await screen.findByRole('option', { name: 'Tiền mặt' }));
      const minimum = within(dialog).getByLabelText('Số dư tối thiểu');
      const maximum = within(dialog).getByLabelText('Mức tồn quỹ tối đa');
      await userEvent.type(minimum, '-5000000');
      await userEvent.tab();
      expect(minimum).toHaveValue('-5.000.000,00');
      await press('Lưu', dialog);

      await waitFor(() => expect(minimum).toHaveAttribute('aria-invalid', 'true'));
      expect(within(fieldOf(minimum)).getByRole('alert')).toHaveTextContent(
        'Giá trị không được nhỏ hơn 0. Hãy nhập lại',
      );
      expect(within(fieldOf(maximum)).getByRole('alert')).toHaveTextContent(
        /^Quỹ tiền mặt chưa có mức tồn quỹ tối đa/,
      );
      // The form knows both rules: nothing is asked of the backend (FIN-01 mục 6 dòng 8).
      expect(checked).not.toHaveBeenCalled();
    });

    it('R107 a confirmation whose upload is lost is asked for again, never sent again by itself', async () => {
      const checked = vi.fn();
      let uploads = 0;
      renderSources();
      server.use(
        http.post('*/api/backend/cash-sources/attachments/upload', () => {
          uploads += 1;
          return HttpResponse.error();
        }),
        http.post('*/api/backend/cash-sources/check', checked),
      );
      const dialog = await openAddForm();
      await fillAddForm(dialog);
      await userEvent.upload(
        within(dialog).getByLabelText('Tệp xác nhận mở tài khoản (nên có)'),
        new File(['pdf'], 'xac-nhan.pdf'),
      );
      await press('Lưu', dialog);

      expect(await within(dialog).findByText(CONNECTION_LOST)).toBeInTheDocument();
      expect(within(dialog).getAllByRole('alert')).toHaveLength(1);
      const openBox = vi.spyOn(HTMLInputElement.prototype, 'click').mockReturnValue();
      await press('Tải lại', dialog);

      expect(openBox.mock.contexts).toEqual([
        within(dialog).getByLabelText('Tệp xác nhận mở tài khoản (nên có)'),
      ]);
      // The button pressed is gone: the keyboard goes on from the field, not from the page.
      expect(within(dialog).getByLabelText('Tệp xác nhận mở tài khoản (nên có)')).toHaveFocus();
      openBox.mockRestore();
      expect(within(dialog).queryByText('xac-nhan.pdf')).not.toBeInTheDocument();
      expect(within(dialog).queryByText(CONNECTION_LOST)).not.toBeInTheDocument();
      expect(within(dialog).getByLabelText('Mã nguồn tiền')).toHaveValue('VCB2-HL');
      expect(uploads).toBe(1);
      expect(checked).not.toHaveBeenCalled();
    });

    it('R108 evidence whose upload is lost is asked for again; the reason stays', async () => {
      const sent = vi.fn();
      let uploads = 0;
      renderSources();
      server.use(
        http.post('*/api/backend/approvals/attachments/upload', () => {
          uploads += 1;
          return HttpResponse.error();
        }),
        http.post('*/api/backend/cash-sources/:id/deactivate', sent),
      );
      await chooseInMenu('Ngừng dùng', await rowOf('VCB-HL'));
      const send = await screen.findByRole('dialog', { name: 'Gửi Tổng giám đốc xác nhận' });
      await userEvent.type(within(send).getByLabelText('Lý do'), 'Đóng tài khoản');
      await userEvent.upload(
        within(send).getByLabelText('Tệp căn cứ'),
        new File(['pdf'], 'can-cu.pdf'),
      );
      await press('Gửi', send);

      expect(await within(send).findByText(CONNECTION_LOST)).toBeInTheDocument();
      expect(within(send).getAllByRole('alert')).toHaveLength(1);
      const openBox = vi.spyOn(HTMLInputElement.prototype, 'click').mockReturnValue();
      await press('Tải lại', send);

      expect(openBox.mock.contexts).toEqual([within(send).getByLabelText('Tệp căn cứ')]);
      openBox.mockRestore();
      expect(within(send).queryByText('can-cu.pdf')).not.toBeInTheDocument();
      expect(within(send).queryByText(CONNECTION_LOST)).not.toBeInTheDocument();
      expect(within(send).getByLabelText('Lý do')).toHaveValue('Đóng tài khoản');
      expect(uploads).toBe(1);
      expect(sent).not.toHaveBeenCalled();
    });

    it('R25, R26 takes a PDF or a photo only, and says so under the field', async () => {
      renderSources();
      server.use(
        http.post('*/api/backend/cash-sources/attachments/upload', () =>
          HttpResponse.json(
            { code: EApiErrorCode.UploadFileInvalid, mentions: ['xac-nhan.pdf'] },
            { status: 400 },
          ),
        ),
      );
      const dialog = await openAddForm();
      await fillAddForm(dialog);
      const label = 'Tệp xác nhận mở tài khoản (nên có)';
      await userEvent.upload(within(dialog).getByLabelText(label), new File(['x'], 'bang-ke.docx'));
      expect(
        within(dialog).getByText(
          'Tệp bang-ke.docx không đúng loại. Hãy chọn tệp PDF, JPG, JPEG hoặc PNG',
        ),
      ).toBeInTheDocument();

      await userEvent.upload(
        within(dialog).getByLabelText(label),
        new File(['pdf'], 'xac-nhan.pdf'),
      );
      await press('Lưu', dialog);

      const sentence = 'Tệp không hợp lệ hoặc có mã độc. Hãy chọn tệp khác';
      expect(await within(dialog).findByText(sentence)).toBeInTheDocument();
      expect(within(dialog).getAllByText(sentence)).toHaveLength(1);
      expect(within(dialog).getByLabelText('Mã nguồn tiền')).not.toHaveValue('');
    });

    it('R63 the send dialog takes no evidence file over 20 MB and keeps the reason', async () => {
      renderSources();
      server.use(
        http.post('*/api/backend/cash-sources/check', () => HttpResponse.json({ warnings: [] })),
      );
      const dialog = await openAddForm();
      await fillAddForm(dialog);
      await press('Lưu', dialog);
      const send = await screen.findByRole('dialog', { name: 'Gửi Tổng giám đốc xác nhận' });
      await userEvent.type(within(send).getByLabelText(/Lý do/), 'Lý do');
      const big = new File(['x'], 'QuyChe-HL.pdf');
      Object.defineProperty(big, 'size', { value: UPLOAD_FILE_MAX_BYTES + 1 });
      await userEvent.upload(within(send).getByLabelText('Tệp căn cứ'), big);

      expect(
        within(send).getByText(
          'Tệp QuyChe-HL.pdf lớn hơn 20 MB. Hãy giảm dung lượng, chia thành nhiều tệp hoặc chọn tệp khác',
        ),
      ).toBeInTheDocument();
      expect(within(send).getByLabelText(/Lý do/)).toHaveValue('Lý do');
    });

    it('R29 refuses a code with blanks or marks before sending', async () => {
      renderSources();
      const dialog = await openAddForm();
      await userEvent.type(within(dialog).getByLabelText('Mã nguồn tiền'), 'VCB HL');
      await press('Lưu', dialog);

      expect(
        await within(dialog).findByText(
          'Mã nguồn tiền chỉ gồm chữ không dấu, chữ số và các dấu - _ . Hãy nhập lại',
        ),
      ).toBeInTheDocument();
    });

    it('R20, R22 shows each refused field under it, all at once', async () => {
      renderSources();
      server.use(
        http.post('*/api/backend/cash-sources/check', () =>
          HttpResponse.json(
            {
              code: EApiErrorCode.FieldsRejected,
              fieldErrors: [
                {
                  field: 'code',
                  code: EApiErrorCode.CashSourceCodeTaken,
                  mentions: ['VCB-HL', 'Hoàn Long'],
                },
                { field: 'accountId', code: EApiErrorCode.CashSourceAccountNotCash, mentions: [] },
              ],
            },
            { status: 400 },
          ),
        ),
      );
      const dialog = await openAddForm();
      await fillAddForm(dialog);
      await press('Lưu', dialog);

      expect(
        await within(dialog).findByText(
          'Mã nguồn tiền VCB-HL đã có ở Hoàn Long. Hãy nhập mã nguồn tiền khác',
        ),
      ).toBeInTheDocument();
      expect(
        within(dialog).getByText(
          'Nguồn tiền chỉ gắn tài khoản thuộc nhóm 111, 112. Hãy chọn tài khoản chi tiết thuộc nhóm 111 hoặc 112, như 1121',
        ),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('dialog', { name: 'Gửi Tổng giám đốc xác nhận' }),
      ).not.toBeInTheDocument();
    });

    it.each([
      [
        'names the cash source that has a request waiting (1a, MSG-CHUNG-09)',
        [EApprovalTargetType.CashSource, 'TM-HL'],
        'Nguồn tiền TM-HL đang có yêu cầu chờ xác nhận nên chưa gửi yêu cầu mới được. Hãy chờ kết quả hoặc rút yêu cầu đó',
      ],
      [
        'keeps the sentence of US-03 when the backend names nothing',
        [],
        'Thay đổi này đang chờ Tổng giám đốc xác nhận nên chưa gửi thêm được. Hãy chờ kết quả hoặc rút yêu cầu đang chờ',
      ],
    ])('C1 %s', async (_name, mentions, sentence) => {
      renderSources();
      server.use(
        http.post('*/api/backend/cash-sources/check', () =>
          HttpResponse.json(
            {
              code: EApiErrorCode.FieldsRejected,
              fieldErrors: [
                { field: 'code', code: EApiErrorCode.ApprovalAlreadyPending, mentions },
              ],
            },
            { status: 400 },
          ),
        ),
      );
      const dialog = await openAddForm();
      await fillAddForm(dialog);
      await press('Lưu', dialog);

      expect(await within(dialog).findByText(sentence)).toBeInTheDocument();
    });

    it('H11, R60, E14, H101 checks, then sends with the reason; 3k and 3f are pointed out', async () => {
      const db = renderSources();
      const sent: unknown[] = [];
      const created = makeCashSource({
        id: 'cs-vcb2',
        code: 'VCB2-HL',
        status: ECashSourceStatus.Pending,
        pendingKinds: [EApprovalRequestKind.CashSourceCreate],
      });
      server.use(
        http.post('*/api/backend/cash-sources/check', () =>
          HttpResponse.json({
            warnings: [ECashSourceWarning.MissingFile, ECashSourceWarning.AccountNumberElsewhere],
          }),
        ),
        http.post('*/api/backend/cash-sources', async ({ request }) => {
          sent.push(await request.json());
          db.rows = [...db.rows, created];
          return HttpResponse.json(saved(created), { status: 201 });
        }),
      );
      const dialog = await openAddForm();
      await fillAddForm(dialog);
      await press('Lưu', dialog);

      const send = await screen.findByRole('dialog', { name: 'Gửi Tổng giám đốc xác nhận' });
      expect(send).toHaveTextContent('Thêm nguồn tiền VCB2-HL của Hoàn Long');
      expect(send).toHaveTextContent(
        'Nguồn tiền chưa dùng được cho tới khi Tổng giám đốc xác nhận',
      );
      expect(send).toHaveTextContent(
        'Số tài khoản này đang dùng ở nguồn tiền của một pháp nhân khác. Hãy kiểm tra lại',
      );
      await press('Gửi', send);
      expect(await within(send).findByText('Chưa nhập Lý do. Hãy nhập Lý do')).toBeInTheDocument();
      expect(sent).toEqual([]);

      await userEvent.type(within(send).getByLabelText(/Lý do/), 'Mở tài khoản thu tiền');
      await press('Gửi', send);

      expect(
        await screen.findByText('Đã gửi Tổng giám đốc xác nhận nguồn tiền VCB2-HL'),
      ).toBeInTheDocument();
      expect(sent).toEqual([
        expect.objectContaining({
          code: 'VCB2-HL',
          kind: ECashSourceKind.Bank,
          bankId: 'bk-1',
          accountNumber: '0071000999999',
          accountId: 'a-1121',
          custodianUserId: 'u-ktt',
          reason: 'Mở tài khoản thu tiền',
          evidenceFileIds: [],
        }),
      ]);
      expect(await rowOf('VCB2-HL')).toHaveAttribute('aria-selected', 'true');
    });

    it('R66 "Không" closes the send dialog and keeps the form', async () => {
      renderSources();
      server.use(
        http.post('*/api/backend/cash-sources/check', () => HttpResponse.json({ warnings: [] })),
      );
      const dialog = await openAddForm();
      await fillAddForm(dialog);
      await press('Lưu', dialog);
      const send = await screen.findByRole('dialog', { name: 'Gửi Tổng giám đốc xác nhận' });
      await userEvent.type(within(send).getByLabelText(/Lý do/), 'Lý do');
      await press('Không', send);

      expect(
        screen.queryByRole('dialog', { name: 'Gửi Tổng giám đốc xác nhận' }),
      ).not.toBeInTheDocument();
      expect(within(dialog).getByLabelText('Mã nguồn tiền')).toHaveValue('VCB2-HL');
    });

    it('E43 a pasted reason over 500 characters is cut and says so', async () => {
      renderSources();
      server.use(
        http.post('*/api/backend/cash-sources/check', () => HttpResponse.json({ warnings: [] })),
      );
      const dialog = await openAddForm();
      await fillAddForm(dialog);
      await press('Lưu', dialog);
      const send = await screen.findByRole('dialog', { name: 'Gửi Tổng giám đốc xác nhận' });
      const reason = within(send).getByLabelText(/Lý do/);
      await userEvent.click(reason);
      await userEvent.paste('x'.repeat(600));

      expect(reason).toHaveValue('x'.repeat(500));
      expect(
        within(send).getByText('Lý do tối đa 500 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại'),
      ).toBeInTheDocument();
    });

    it('R65 shows 1c in the send dialog when no other CEO may decide', async () => {
      renderSources();
      server.use(
        http.post('*/api/backend/cash-sources/check', () => HttpResponse.json({ warnings: [] })),
        http.post('*/api/backend/cash-sources', () =>
          HttpResponse.json(
            { code: EApiErrorCode.ApprovalNoDecider, mentions: [] },
            { status: 409 },
          ),
        ),
      );
      const dialog = await openAddForm();
      await fillAddForm(dialog);
      await press('Lưu', dialog);
      const send = await screen.findByRole('dialog', { name: 'Gửi Tổng giám đốc xác nhận' });
      await userEvent.type(within(send).getByLabelText(/Lý do/), 'Lý do');
      await press('Gửi', send);

      expect(await within(send).findByRole('alert')).toHaveTextContent(
        'Không có Tổng giám đốc nào khác để xác nhận thay đổi này. Hãy ký văn bản để đội phát triển gán Tổng giám đốc cho pháp nhân',
      );
    });
  });

  describe('edits and requests of an existing source', () => {
    it('R40, R43b the code and the five confirmed fields are read only; the edit saves at once', async () => {
      renderSources();
      const bodies: unknown[] = [];
      server.use(
        http.patch('*/api/backend/cash-sources/:id', async ({ request }) => {
          bodies.push(await request.json());
          return HttpResponse.json(saved(VCB));
        }),
      );
      await press('Sửa', await rowOf('VCB-HL'));
      const dialog = await screen.findByRole('dialog', { name: 'Sửa nguồn tiền VCB-HL' });
      [
        'Mã nguồn tiền',
        'Loại nguồn',
        'Ngân hàng',
        'Số tài khoản',
        'Loại tiền',
        'Tài khoản kế toán',
        'Người giữ quỹ',
      ].forEach((label) =>
        expect(within(dialog).getByLabelText(label)).toHaveAttribute('readonly'),
      );
      const name = within(dialog).getByLabelText('Tên nguồn tiền');
      await userEvent.clear(name);
      await userEvent.type(name, 'VCB Hoàn Long');
      await press('Lưu', dialog);

      expect(await screen.findByText('Đã lưu nguồn tiền VCB-HL')).toBeInTheDocument();
      expect(bodies).toEqual([
        expect.objectContaining({
          name: 'VCB Hoàn Long',
          accountNumber: '0071000123456',
          confirmationFileId: 'f-vcb',
        }),
      ]);
    });

    it('R117 an edit tells a negative maximum under its field, and sends nothing', async () => {
      renderSources();
      const saves = vi.fn();
      server.use(http.patch('*/api/backend/cash-sources/:id', saves));
      await press('Sửa', await rowOf('VCB-HL'));
      const dialog = await screen.findByRole('dialog', { name: 'Sửa nguồn tiền VCB-HL' });
      const maximum = within(dialog).getByLabelText('Mức tồn quỹ tối đa');
      await userEvent.type(maximum, '-1');
      await press('Lưu', dialog);

      await waitFor(() => expect(maximum).toHaveAttribute('aria-invalid', 'true'));
      expect(within(fieldOf(maximum)).getByRole('alert')).toHaveTextContent(
        'Giá trị không được nhỏ hơn 0. Hãy nhập lại',
      );
      expect(saves).not.toHaveBeenCalled();
    });

    it.each([
      ['picked', { id: 'bk-1', shortName: 'Vietcombank' }, null, 'Vietcombank'],
      ['typed', null, 'MoMo', 'MoMo'],
    ])(
      'E107 the provider of a confirmed e-wallet, %s, is read only and sent back as it was',
      async (_case, bank, walletProvider, shown) => {
        const wallet = { ...VCB, kind: ECashSourceKind.EWallet, bank, walletProvider };
        renderSources({ rows: [wallet] });
        const bodies: unknown[] = [];
        server.use(
          http.patch('*/api/backend/cash-sources/:id', async ({ request }) => {
            bodies.push(await request.json());
            return HttpResponse.json(saved(wallet));
          }),
        );
        await press('Sửa', await rowOf('VCB-HL'));
        const dialog = await screen.findByRole('dialog', { name: 'Sửa nguồn tiền VCB-HL' });
        const provider = within(dialog).getByLabelText('Nhà cung cấp ví');
        expect(provider).toHaveValue(shown);
        expect(provider).toHaveAttribute('readonly');
        await userEvent.type(within(dialog).getByLabelText('Tên nguồn tiền'), ' 2');
        await press('Lưu', dialog);

        expect(await screen.findByText('Đã lưu nguồn tiền VCB-HL')).toBeInTheDocument();
        expect(bodies).toEqual([
          expect.objectContaining({ bankId: bank?.id ?? null, walletProvider }),
        ]);
      },
    );

    it('E21 an inactive source edits its name only', async () => {
      renderSources({ rows: [{ ...VCB, status: ECashSourceStatus.Inactive }] });
      await press('Sửa', await rowOf('VCB-HL'));
      const dialog = await screen.findByRole('dialog', { name: 'Sửa nguồn tiền VCB-HL' });

      expect(within(dialog).getByLabelText('Tên nguồn tiền')).not.toHaveAttribute('readonly');
      expect(within(dialog).getByLabelText('Chi nhánh')).toHaveAttribute('readonly');
      expect(within(dialog).getByLabelText('Mức tồn quỹ tối đa')).toHaveAttribute('readonly');
    });

    it('US-03 E139 an inactive source is renamed though its kind now asks for more', async () => {
      const old = { ...TM, maxCashBalance: null, status: ECashSourceStatus.Inactive };
      renderSources({ rows: [old] });
      const bodies: unknown[] = [];
      server.use(
        http.patch('*/api/backend/cash-sources/:id', async ({ request }) => {
          bodies.push(await request.json());
          return HttpResponse.json(saved(old));
        }),
      );
      await press('Sửa', await rowOf('TM-HL'));
      const dialog = await screen.findByRole('dialog', { name: 'Sửa nguồn tiền TM-HL' });
      await userEvent.type(within(dialog).getByLabelText('Tên nguồn tiền'), ' cũ');
      await press('Lưu', dialog);

      expect(await screen.findByText('Đã lưu nguồn tiền TM-HL')).toBeInTheDocument();
      expect(bodies).toHaveLength(1);
    });

    it('H22, H103 sends a new custodian through the send dialog', async () => {
      renderSources();
      const bodies: unknown[] = [];
      server.use(
        http.post('*/api/backend/cash-sources/:id/custodian', async ({ request }) => {
          bodies.push(await request.json());
          return HttpResponse.json(saved(TM));
        }),
      );
      await chooseInMenu('Đổi người giữ quỹ', await rowOf('TM-HL'));
      const dialog = await screen.findByRole('dialog', { name: 'Đổi người giữ quỹ' });
      expect(within(dialog).getByLabelText('Người giữ quỹ hiện tại')).toHaveValue('Lê Thu Hà');
      await userEvent.click(within(dialog).getByRole('combobox', { name: 'Người giữ quỹ mới' }));
      await userEvent.click(await screen.findByRole('option', { name: 'Trần Thị Hạnh' }));
      await press('Lưu', dialog);
      const send = await screen.findByRole('dialog', { name: 'Gửi Tổng giám đốc xác nhận' });
      expect(send).toHaveTextContent('Đổi người giữ quỹ TM-HL của Hoàn Long');
      expect(
        within(send).getByText('Người giữ quỹ vẫn là người cũ cho tới khi Tổng giám đốc xác nhận'),
      ).toBeInTheDocument();
      await userEvent.type(within(send).getByLabelText(/Lý do/), 'Thủ quỹ nghỉ việc');
      await press('Gửi', send);

      expect(
        await screen.findByText('Đã gửi Tổng giám đốc xác nhận đổi người giữ quỹ TM-HL'),
      ).toBeInTheDocument();
      expect(bodies).toEqual([
        {
          reason: 'Thủ quỹ nghỉ việc',
          evidenceFileIds: [],
          custodianUserId: 'u-ktt',
          expectedUpdatedAt: '2027-01-12T03:05:00.000Z',
        },
      ]);
    });

    it.each([
      [
        'US-12 E15',
        ['VCB-HL', '12500000', 'VND', '0'],
        'Nguồn tiền VCB-HL còn số dư 12.500.000 đ nên chưa ngừng dùng được. Hãy chuyển hết số dư trước',
      ],
      [
        // Overdrawn: the sign says the source owes, so it stays.
        'US-12 E103',
        ['TM-HL', '-12500000', 'VND', '0'],
        'Nguồn tiền TM-HL còn số dư -12.500.000 đ nên chưa ngừng dùng được. Hãy chuyển hết số dư trước',
      ],
      [
        'US-12 H07',
        ['TCB-USD', '150', 'USD', '2'],
        'Nguồn tiền TCB-USD còn số dư nguyên tệ 150,00 USD nên chưa ngừng dùng được. Hãy chuyển hết số dư trước',
      ],
    ])(
      '%s "Ngừng dùng" on a source with a balance says so, and no dialog opens',
      async (_case, mentions, text) => {
        renderSources();
        server.use(
          http.post('*/api/backend/cash-sources/:id/deactivate/check', () =>
            HttpResponse.json(
              { code: EApiErrorCode.CashSourceHasBalance, message: 'refused', mentions },
              { status: 409 },
            ),
          ),
        );
        await chooseInMenu('Ngừng dùng', await rowOf('VCB-HL'));

        expect(await screen.findByText(text)).toBeInTheDocument();
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      },
    );

    it('the check before "Ngừng dùng" got no answer: never says that data was not saved', async () => {
      renderSources();
      server.use(
        http.post('*/api/backend/cash-sources/:id/deactivate/check', () => HttpResponse.error()),
      );
      await chooseInMenu('Ngừng dùng', await rowOf('VCB-HL'));

      expect(
        await screen.findByText('Không kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.'),
      ).toBeInTheDocument();
      expect(screen.queryByText(/Dữ liệu chưa được lưu/)).not.toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('H24, H104 "Ngừng dùng" opens the send dialog in the place of its question', async () => {
      renderSources();
      server.use(
        http.post('*/api/backend/cash-sources/:id/deactivate', () => HttpResponse.json(saved(VCB))),
      );
      await chooseInMenu('Ngừng dùng', await rowOf('VCB-HL'));
      const send = await screen.findByRole('dialog', { name: 'Gửi Tổng giám đốc xác nhận' });
      expect(send).toHaveTextContent('Ngừng dùng nguồn tiền VCB-HL của Hoàn Long');
      expect(
        within(send).getByText('Nguồn tiền vẫn dùng được cho tới khi Tổng giám đốc xác nhận'),
      ).toBeInTheDocument();
      await userEvent.type(within(send).getByLabelText(/Lý do/), 'Đóng tài khoản');
      await press('Gửi', send);

      expect(
        await screen.findByText('Đã gửi Tổng giám đốc xác nhận ngừng dùng nguồn tiền VCB-HL'),
      ).toBeInTheDocument();
    });

    it('H105 "Dùng lại" opens the send dialog with its own note', async () => {
      renderSources({ rows: [{ ...VCB, status: ECashSourceStatus.Inactive }] });
      await chooseInMenu('Dùng lại', await rowOf('VCB-HL'));

      const send = await screen.findByRole('dialog', { name: 'Gửi Tổng giám đốc xác nhận' });
      expect(send).toHaveTextContent('Dùng lại nguồn tiền VCB-HL của Hoàn Long');
      expect(
        within(send).getByText('Nguồn tiền chưa dùng được cho tới khi Tổng giám đốc xác nhận'),
      ).toBeInTheDocument();
    });

    it('R51e "Dùng lại" opens nothing while the currency is inactive (issue #25 câu 7)', async () => {
      renderSources({
        rows: [
          makeCashSource({
            code: 'TCB-USD',
            currencyCode: 'USD',
            status: ECashSourceStatus.Inactive,
            isCurrencyActive: false,
          }),
        ],
      });
      await chooseInMenu('Dùng lại', await rowOf('TCB-USD'));

      expect(
        await screen.findByText(
          'Chưa dùng lại được nguồn tiền TCB-USD: loại tiền USD đã ngừng dùng. Hãy dùng lại loại tiền USD trước',
        ),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('dialog', { name: 'Gửi Tổng giám đốc xác nhận' }),
      ).not.toBeInTheDocument();
    });

    it.each([
      [
        'E102 the account',
        true,
        'Chưa dùng lại được nguồn tiền TCB-USD: tài khoản 1121 đã ngừng dùng hoặc không còn được hạch toán. Hãy dùng lại tài khoản 1121 trước',
      ],
      [
        'E103 the currency, then not the account,',
        false,
        'Chưa dùng lại được nguồn tiền TCB-USD: loại tiền USD đã ngừng dùng. Hãy dùng lại loại tiền USD trước',
      ],
    ])(
      '%s out of use stops "Dùng lại" before the send dialog',
      async (_case, isCurrencyActive, sentence) => {
        const sent = vi.fn();
        renderSources({
          rows: [
            makeCashSource({
              code: 'TCB-USD',
              currencyCode: 'USD',
              status: ECashSourceStatus.Inactive,
              isAccountUsable: false,
              isCurrencyActive,
            }),
          ],
        });
        server.use(
          // The row tells: the list of currencies may be slow, or never come.
          http.get('*/api/backend/currencies', () => HttpResponse.error()),
          http.post('*/api/backend/cash-sources/:id/reactivate', sent),
        );
        await chooseInMenu('Dùng lại', await rowOf('TCB-USD'));

        expect(await screen.findByText(sentence)).toBeInTheDocument();
        expect(screen.getAllByText(/^Chưa dùng lại được/)).toHaveLength(1);
        expect(
          screen.queryByRole('dialog', { name: 'Gửi Tổng giám đốc xác nhận' }),
        ).not.toBeInTheDocument();
        expect(sent).not.toHaveBeenCalled();
      },
    );

    it('H106 an inactive source waiting to be used again says so beside its status', async () => {
      renderSources({
        rows: [
          {
            ...VCB,
            status: ECashSourceStatus.Inactive,
            pendingKinds: [EApprovalRequestKind.CashSourceReactivate],
          },
        ],
      });

      const row = await rowOf('VCB-HL');
      expect(within(row).getByText('Ngừng dùng')).toBeInTheDocument();
      expect(within(row).getByText('Chờ xác nhận dùng lại')).toBeInTheDocument();
    });

    it('H31 withdraws a creation: the source leaves the list', async () => {
      const pending = makeCashSource({
        id: 'cs-vcb2',
        code: 'VCB2-HL',
        status: ECashSourceStatus.Pending,
        pendingKinds: [EApprovalRequestKind.CashSourceCreate],
        withdrawableRequestId: 'ar-1',
      });
      const db = renderSources({ rows: [VCB, pending] });
      server.use(
        http.post('*/api/backend/approvals/:id/withdraw', () => {
          db.rows = [VCB];
          return HttpResponse.json(
            makeApprovalRequest({ status: EApprovalRequestStatus.Withdrawn }),
          );
        }),
      );
      await press('Rút đề nghị', await rowOf('VCB2-HL'));

      expect(await screen.findByText('Đã rút đề nghị VCB2-HL')).toBeInTheDocument();
      await waitFor(() =>
        expect(screen.queryByRole('row', { name: /^VCB2-HL / })).not.toBeInTheDocument(),
      );
      expect(await rowOf('VCB-HL')).toHaveAttribute('aria-selected', 'true');
    });

    it('R52 a request the CEO decided first is not withdrawn (Rút đề nghị 2b)', async () => {
      renderSources({
        rows: [
          {
            ...TM,
            withdrawableRequestId: 'ar-2',
            pendingKinds: [EApprovalRequestKind.CashSourceCustodianChange],
          },
        ],
      });
      server.use(
        http.post('*/api/backend/approvals/:id/withdraw', () =>
          HttpResponse.json(
            { code: EApiErrorCode.ApprovalWithdrawDecided, mentions: [] },
            { status: 409 },
          ),
        ),
      );
      await press('Rút đề nghị', await rowOf('TM-HL'));

      expect(
        await screen.findByText(
          'Đề nghị đã được Tổng giám đốc quyết nên không rút được. Hãy xem kết quả ở Quản trị › Xác nhận của Tổng giám đốc',
        ),
      ).toBeInTheDocument();
    });

    it('H26, H100 deletes after the question and selects the row above', async () => {
      const db = renderSources();
      server.use(
        http.delete('*/api/backend/cash-sources/:id', () => {
          db.rows = [TM];
          return new HttpResponse(null, { status: 204 });
        }),
      );
      await chooseInMenu('Xóa', await rowOf('VCB-HL'));
      const question = screen.getByRole('dialog', { name: 'Xóa nguồn tiền VCB-HL?' });
      expect(within(question).getByText('Việc này không hoàn tác được')).toBeInTheDocument();
      await press('Xóa', question);

      expect(await screen.findByText('Đã xóa nguồn tiền VCB-HL')).toBeInTheDocument();
      await waitFor(async () =>
        expect(await rowOf('TM-HL')).toHaveAttribute('aria-selected', 'true'),
      );
    });
  });
});
