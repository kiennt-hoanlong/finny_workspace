import {
  EApiErrorCode,
  ECatalogStatus,
  EEntryLineRole,
  EEntrySide,
  EPermissionAction,
  ETransactionKind,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  hoanLongFixture,
  makeAccount,
  makeDefaultAccount,
  makeVoucherType,
  renderFin02App,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { routes } from '../router';

import type { IDefaultAccount } from '@finny/shared';

const { View, Create, Update, Delete } = EPermissionAction;

const ROUTE = '/catalogs/default-accounts';

const PC = makeVoucherType();
const PT = makeVoucherType({ id: 'vt-pt', code: 'PT', name: 'Phiếu thu' });
const HL = { id: hoanLongFixture.id, name: hoanLongFixture.name };

const D1 = makeDefaultAccount();
const D2 = makeDefaultAccount({
  id: 'da-d2',
  company: HL,
  voucherType: null,
  lineRole: EEntryLineRole.Expense,
  side: EEntrySide.Debit,
  account: { id: 'acc-64279', code: '64279', name: 'Chi phí khác của HL' },
});
const D3 = makeDefaultAccount({
  id: 'da-d3',
  voucherType: { id: PT.id, code: PT.code, name: PT.name },
  side: EEntrySide.Debit,
  status: ECatalogStatus.Inactive,
});

const ACCOUNTS = [
  makeAccount({ id: 'acc-1111', code: '1111', name: 'Tiền Việt Nam' }),
  makeAccount({ id: 'acc-1112', code: '1112', name: 'Ngoại tệ' }),
  makeAccount({ id: 'acc-131', code: '131', name: 'Phải thu của khách hàng' }),
  makeAccount({ id: 'acc-64279', code: '64279', name: 'Chi phí khác của HL', isOwn: true }),
];

interface IDb {
  rows: IDefaultAccount[];
  searches: string[];
  bodies: unknown[];
}

/** Rows of the list under `?status=`, as the backend filters them. */
const filterRows = (rows: IDefaultAccount[], search: string): IDefaultAccount[] => {
  const status = new URLSearchParams(search).get('status') ?? ECatalogStatus.Active;
  return status === 'ALL' ? rows : rows.filter((row) => row.status === status);
};

/** The backend of the list: answers `db.rows`, keeps the search of each read and each body. */
const renderDefaults = (
  rows: IDefaultAccount[] = [D2, D1, D3],
  options: { actions?: EPermissionAction[]; isCompanyActive?: boolean } = {},
) => {
  const db: IDb = { rows, searches: [], bodies: [] };
  server.use(
    http.get('*/api/backend/default-accounts', ({ request }) => {
      const { search } = new URL(request.url);
      db.searches.push(search);
      return HttpResponse.json(filterRows(db.rows, search));
    }),
    http.get('*/api/backend/voucher-types', () => HttpResponse.json([PC, PT])),
    http.get('*/api/backend/accounts', () => HttpResponse.json(ACCOUNTS)),
  );
  renderFin02App({
    routes,
    route: ROUTE,
    actions: options.actions ?? [View, Create, Update, Delete],
    company: { ...hoanLongFixture, isActive: options.isCompanyActive ?? true },
  });
  return db;
};

const rowOf = async (name: RegExp) => screen.findByRole('row', { name });

/** Picks `option` in the mindra-ui select named `name`. */
const choose = async (name: string | RegExp, option: string) => {
  const dialog = screen.queryByRole('dialog');
  await userEvent.click(within(dialog ?? document.body).getByRole('combobox', { name }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
};

const optionsOf = async (name: string | RegExp): Promise<string[]> => {
  await userEvent.click(within(screen.getByRole('dialog')).getByRole('combobox', { name }));
  const options = (await screen.findAllByRole('option')).map((option) => option.textContent);
  await userEvent.keyboard('{Escape}');
  return options;
};

const refuse = (code: EApiErrorCode, mentions: string[] = [], status = 409) =>
  HttpResponse.json({ code, message: 'refused', mentions }, { status });

const openAdd = async () => {
  await userEvent.click(await screen.findByRole('button', { name: 'Thêm' }));
  return screen.findByRole('dialog', { name: 'Thêm tài khoản ngầm định' });
};

describe('Danh mục › Tài khoản ngầm định (FIN-02 UC 4.12)', () => {
  beforeEach(() => {
    stubModalDialogs();
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('H12 shows the columns of bước 1, Đang dùng by default, own rows first', async () => {
    const db = renderDefaults();

    const own = await rowOf(/^Riêng Hoàn Long /);
    expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
      'Phạm vi',
      'Loại chứng từ',
      'Loại nghiệp vụ',
      'Vai trò dòng',
      'Bên',
      'Tài khoản',
      'Trạng thái',
      'Thao tác',
    ]);
    expect(
      within(own)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual([
      'Riêng Hoàn Long',
      'Mọi loại',
      'Mọi loại',
      'Chi phí',
      'Nợ',
      '64279',
      'Đang dùng',
      'SửaNgừng dùng',
    ]);
    expect(screen.getAllByRole('row')).toHaveLength(3);
    expect(db.searches[0]).toBe('?status=ACTIVE');
    expect(screen.getByRole('button', { name: 'Thêm' })).toBeInTheDocument();
  });

  it('E26 sends each filter; "Tất cả" shows a stopped row with "Sửa" and "Dùng lại"', async () => {
    const db = renderDefaults();
    await rowOf(/^Riêng Hoàn Long /);

    await choose('Phạm vi', 'Riêng');
    await waitFor(() => expect(db.searches.at(-1)).toBe('?scope=COMPANY&status=ACTIVE'));
    await choose('Phạm vi', 'Tất cả');
    await choose('Loại chứng từ', 'Phiếu chi');
    await waitFor(() => expect(db.searches.at(-1)).toBe('?voucherTypeId=vt-pc&status=ACTIVE'));
    await choose('Loại chứng từ', 'Tất cả');
    await choose('Vai trò dòng', 'Tiền');
    await waitFor(() => expect(db.searches.at(-1)).toBe('?lineRole=CASH&status=ACTIVE'));
    await choose('Vai trò dòng', 'Tất cả');
    await choose('Trạng thái', 'Tất cả');

    const stopped = await rowOf(/^Dùng chung cả nhóm Phiếu thu /);
    expect(within(stopped).getByText('Ngừng dùng')).toBeInTheDocument();
    expect(within(stopped).getByRole('button', { name: 'Sửa' })).toBeInTheDocument();
    expect(within(stopped).getByRole('button', { name: 'Dùng lại' })).toBeInTheDocument();
  });

  it('says so when no row matches the filters', async () => {
    renderDefaults([]);
    expect(await screen.findByText('Chưa có tài khoản ngầm định nào')).toBeInTheDocument();
    await choose('Trạng thái', 'Ngừng dùng');
    expect(await screen.findByText('Không có tài khoản ngầm định phù hợp')).toBeInTheDocument();
  });

  it('H13 adds a shared row with shared accounts only, then selects it', async () => {
    const db = renderDefaults();
    const added = makeDefaultAccount({
      id: 'da-new',
      voucherType: { id: PT.id, code: PT.code, name: PT.name },
      transactionKind: ETransactionKind.CustomerReceipt,
      lineRole: EEntryLineRole.Receivable,
      account: { id: 'acc-131', code: '131', name: 'Phải thu của khách hàng' },
    });
    server.use(
      http.post('*/api/backend/default-accounts', async ({ request }) => {
        db.bodies.push(await request.json());
        db.rows = [...db.rows, added];
        return HttpResponse.json(added);
      }),
    );
    const dialog = await openAdd();
    expect(
      within(dialog).getByText(
        'Chỉ áp dụng cho chứng từ lập sau lúc lưu; chứng từ và bút toán đã có giữ nguyên.',
      ),
    ).toBeInTheDocument();
    expect(await optionsOf('Tài khoản')).toEqual([
      'Chọn tài khoản',
      '1111 - Tiền Việt Nam',
      '1112 - Ngoại tệ',
      '131 - Phải thu của khách hàng',
    ]);

    await choose('Loại chứng từ', 'Phiếu thu');
    await choose('Loại nghiệp vụ', 'Thu tiền khách hàng');
    await choose('Vai trò dòng', 'Phải thu');
    await choose('Bên', 'Có');
    await choose('Tài khoản', '131 - Phải thu của khách hàng');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    expect(
      await screen.findByText('Đã thêm tài khoản ngầm định Phiếu thu, Phải thu, Có 131'),
    ).toBeInTheDocument();
    expect(db.bodies[0]).toEqual({
      scope: 'SHARED',
      voucherTypeId: 'vt-pt',
      transactionKind: 'CUSTOMER_RECEIPT',
      lineRole: 'RECEIVABLE',
      side: 'CREDIT',
      accountId: 'acc-131',
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await rowOf(/Phải thu 131|Phải thu Có 131/)).toHaveAttribute('aria-selected', 'true');
  });

  it('H14, R37 a company row shows the fixed company and its own accounts; going shared clears one', async () => {
    renderDefaults();
    await openAdd();

    await choose('Phạm vi', 'Riêng');
    expect(screen.getByRole('textbox', { name: 'Pháp nhân' })).toHaveValue('Hoàn Long');
    expect(screen.getByRole('textbox', { name: 'Pháp nhân' })).toHaveAttribute('readonly');
    expect(
      screen.getByText('Dòng riêng chọn được cả tài khoản riêng của Hoàn Long'),
    ).toBeInTheDocument();
    await choose('Tài khoản', '64279 - Chi phí khác của HL');

    await choose('Phạm vi', 'Dùng chung cả nhóm');
    expect(screen.queryByRole('textbox', { name: 'Pháp nhân' })).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Tài khoản' })).toHaveTextContent('Chọn tài khoản');
  });

  it('R30 to R32 3b names each empty field and sends nothing', async () => {
    const db = renderDefaults();
    await openAdd();

    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    expect(
      await screen.findByText('Chưa chọn Vai trò dòng. Hãy chọn Vai trò dòng'),
    ).toBeInTheDocument();
    expect(screen.getByText('Chưa chọn Bên. Hãy chọn Bên')).toBeInTheDocument();
    expect(screen.getByText('Chưa nhập Tài khoản. Hãy nhập Tài khoản')).toBeInTheDocument();
    expect(db.bodies).toEqual([]);
  });

  it('R33 3a stays in the dialog', async () => {
    renderDefaults();
    server.use(
      http.post('*/api/backend/default-accounts', () => refuse(EApiErrorCode.DefaultAccountTaken)),
    );
    await openAdd();
    await choose('Loại chứng từ', 'Phiếu chi');
    await choose('Vai trò dòng', 'Tiền');
    await choose('Bên', 'Có');
    await choose('Tài khoản', '1111 - Tiền Việt Nam');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    expect(
      await screen.findByText('Đã có tài khoản ngầm định cho tổ hợp này. Hãy sửa dòng đã có'),
    ).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Thêm tài khoản ngầm định' })).toBeInTheDocument();
  });

  it('E29 says the working company changed since the form opened, and stays open', async () => {
    renderDefaults();
    server.use(
      http.post('*/api/backend/default-accounts', () =>
        refuse(EApiErrorCode.WorkingCompanyChanged),
      ),
    );
    await openAdd();
    await choose('Vai trò dòng', 'Tiền');
    await choose('Bên', 'Có');
    await choose('Tài khoản', '1111 - Tiền Việt Nam');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    expect(
      await screen.findByText(
        'Bạn đã chuyển sang pháp nhân khác. Hãy mở lại biểu mẫu ở pháp nhân cần lưu',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Thêm tài khoản ngầm định' })).toBeInTheDocument();
  });

  it('H15 edits a row with every field open and says "Đã lưu"', async () => {
    const db = renderDefaults();
    server.use(
      http.patch('*/api/backend/default-accounts/da-d1', async ({ request }) => {
        db.bodies.push(await request.json());
        const saved = { ...D1, account: { id: 'acc-1112', code: '1112', name: 'Ngoại tệ' } };
        db.rows = db.rows.map((row) => (row.id === D1.id ? saved : row));
        return HttpResponse.json(saved);
      }),
    );
    const row = await rowOf(/^Dùng chung cả nhóm Phiếu chi /);
    await userEvent.click(within(row).getByRole('button', { name: 'Sửa' }));
    await screen.findByRole('dialog', { name: 'Sửa tài khoản ngầm định' });

    await choose('Tài khoản', '1112 - Ngoại tệ');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    expect(
      await screen.findByText('Đã lưu tài khoản ngầm định Phiếu chi, Tiền'),
    ).toBeInTheDocument();
    expect(db.bodies[0]).toEqual({
      scope: 'SHARED',
      voucherTypeId: 'vt-pc',
      transactionKind: null,
      lineRole: 'CASH',
      side: 'CREDIT',
      accountId: 'acc-1112',
      expectedUpdatedAt: '2027-01-12T03:05:00.000Z',
    });
  });

  it('H16 asks before "Ngừng dùng", then moves the status filter to the row', async () => {
    const db = renderDefaults();
    server.use(
      http.post('*/api/backend/default-accounts/da-d1/deactivate', () => {
        const saved = { ...D1, status: ECatalogStatus.Inactive };
        db.rows = db.rows.map((row) => (row.id === D1.id ? saved : row));
        return HttpResponse.json(saved);
      }),
    );
    const row = await rowOf(/^Dùng chung cả nhóm Phiếu chi /);
    await userEvent.click(within(row).getByRole('button', { name: 'Ngừng dùng' }));

    const question = await screen.findByRole('dialog');
    expect(
      within(question).getByText('Ngừng dùng tài khoản ngầm định Phiếu chi, Tiền?'),
    ).toBeInTheDocument();
    expect(
      within(question).getByText('Dòng này sẽ không còn được dùng để điền sẵn tài khoản'),
    ).toBeInTheDocument();
    await userEvent.click(within(question).getByRole('button', { name: 'Ngừng dùng' }));

    expect(
      await screen.findByText('Đã ngừng dùng tài khoản ngầm định Phiếu chi, Tiền'),
    ).toBeInTheDocument();
    await waitFor(() => expect(db.searches.at(-1)).toBe('?status=INACTIVE'));
    expect(await rowOf(/^Dùng chung cả nhóm Phiếu chi /)).toHaveAttribute('aria-selected', 'true');
  });

  it('H17 "Dùng lại" asks nothing', async () => {
    const db = renderDefaults();
    server.use(
      http.post('*/api/backend/default-accounts/da-d3/reactivate', () => {
        const saved = { ...D3, status: ECatalogStatus.Active };
        db.rows = db.rows.map((row) => (row.id === D3.id ? saved : row));
        return HttpResponse.json(saved);
      }),
    );
    await rowOf(/^Riêng Hoàn Long /);
    await choose('Trạng thái', 'Ngừng dùng');
    const row = await rowOf(/^Dùng chung cả nhóm Phiếu thu /);
    await userEvent.click(within(row).getByRole('button', { name: 'Dùng lại' }));

    expect(
      await screen.findByText('Đã dùng lại tài khoản ngầm định Phiếu thu, Tiền'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('E11 "Hủy" closes an untouched form and asks once something is chosen', async () => {
    renderDefaults();
    await openAdd();
    await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await openAdd();
    await choose('Bên', 'Nợ');
    await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));
    expect(await screen.findByRole('button', { name: 'Ở lại' })).toBeInTheDocument();
  });

  it('R43 Xem and Sửa only: "Sửa" shows, "Thêm", "Ngừng dùng" do not', async () => {
    renderDefaults(undefined, { actions: [View, Update] });
    const row = await rowOf(/^Riêng Hoàn Long /);

    expect(within(row).getByRole('button', { name: 'Sửa' })).toBeInTheDocument();
    expect(within(row).queryByRole('button', { name: 'Ngừng dùng' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Thêm' })).not.toBeInTheDocument();
  });

  it('E28 an inactive company only shows the list', async () => {
    renderDefaults(undefined, { isCompanyActive: false });
    const row = await rowOf(/^Riêng Hoàn Long /);

    expect(within(row).queryAllByRole('button')).toEqual([]);
    expect(screen.queryByRole('button', { name: 'Thêm' })).not.toBeInTheDocument();
  });
});
