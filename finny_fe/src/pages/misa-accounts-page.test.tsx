import {
  EApiErrorCode,
  ECatalogStatus,
  ECompanyRole,
  EMisaAccountFilter,
  EPermissionAction,
  filterMisaAccounts,
} from '@finny/shared';
import { onlineManager } from '@tanstack/react-query';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { setSessionUserReader } from '@/lib';
import {
  hoanLongFixture,
  makeAccount,
  makeMisaAccount,
  makeMisaTarget,
  renderFin02App,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { routes } from '../router';

import type { IMisaAccount, IUpdateMisaAccountInput } from '@finny/shared';

const writer = vi.hoisted(() => ({ toFile: vi.fn<(name: string) => Promise<void>>() }));
vi.mock('write-excel-file/browser', () => ({ default: () => ({ toFile: writer.toFile }) }));

const { View, Update, Export } = EPermissionAction;
const ROUTE = '/catalogs/misa-accounts';
const EMPTY = 'Không tìm thấy tài khoản phù hợp. Hãy đổi từ khóa hoặc bộ lọc';

const M229 = makeMisaAccount({ code: '229', name: 'Dự phòng tổn thất tài sản' });
const M334 = makeMisaAccount({ code: '334', name: 'Phải trả người lao động' });
const M5118 = makeMisaAccount();
const M1122 = makeMisaAccount({
  code: '1122',
  name: 'Ngoại tệ',
  finnyAccount: makeMisaTarget('1122', 'Ngoại tệ'),
});
const M3385 = makeMisaAccount({
  code: '3385',
  name: 'Bảo hiểm thất nghiệp',
  finnyAccount: makeMisaTarget('3386', 'Bảo hiểm thất nghiệp'),
  editedBy: { id: 'u-9', name: 'Trần Kế Toán' },
  editedAt: '2027-01-08T02:15:00.000Z',
});
const ROWS = [M1122, M229, M334, M3385, M5118];

const CHART = ['1122', '2291', '3341', '5111', '5113'].map((code) =>
  makeAccount({ id: `a-${code}`, code, name: `Tài khoản ${code}` }),
);

interface IRenderOptions {
  rows?: IMisaAccount[];
  actions?: EPermissionAction[];
  route?: string;
  chart?: typeof CHART;
  isActive?: boolean;
}

/** The app at the lookup, on a backend that saves and exports as the real one does. */
const renderLookup = ({
  rows = ROWS,
  actions = [View, Update, Export],
  route = ROUTE,
  chart = CHART,
  isActive = true,
}: IRenderOptions = {}) => {
  const db = { rows, saves: [] as IUpdateMisaAccountInput[], logged: [] as string[] };
  server.use(
    http.get('*/api/backend/misa-accounts', () => HttpResponse.json(db.rows)),
    http.get('*/api/backend/accounts', () => HttpResponse.json(chart)),
    http.patch('*/api/backend/misa-accounts/:id', async ({ request, params }) => {
      const input = (await request.json()) as IUpdateMisaAccountInput;
      db.saves.push(input);
      const account = chart.find(({ id }) => id === input.finnyAccountId);
      const row = db.rows.find(({ id }) => id === params.id);
      if (!row || !account) return new HttpResponse(null, { status: 404 });
      const saved: IMisaAccount = {
        ...row,
        finnyAccount: { id: account.id, code: account.code, name: account.name },
        editedBy: { id: 'u-1', name: 'Kế toán trưởng' },
        editedAt: '2027-01-09T02:00:00.000Z',
        updatedAt: '2027-01-09T02:00:00.000Z',
      };
      db.rows = db.rows.map((one) => (one.id === row.id ? saved : one));
      return HttpResponse.json(saved);
    }),
    http.post('*/api/backend/misa-accounts/export', ({ request }) => {
      const params = new URL(request.url).searchParams;
      const show = Object.values(EMisaAccountFilter).find((value) => value === params.get('show'));
      const shown = filterMisaAccounts(db.rows, { q: params.get('q') ?? '', show });
      return shown.length === 0
        ? HttpResponse.json({ code: EApiErrorCode.MisaAccountExportEmpty }, { status: 409 })
        : HttpResponse.json({
            companyName: 'Hoàn Long',
            exportedAt: '2027-01-05T02:15:00.000Z',
            exportedBy: 'Kế toán',
            rows: shown,
          });
    }),
    http.post('*/api/backend/misa-accounts/export/done', ({ request }) => {
      db.logged.push(new URL(request.url).search);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const { router } = renderFin02App({
    routes,
    route,
    actions,
    company: { ...hoanLongFixture, isActive },
  });
  return { db, router };
};

const rowOf = async (code: string) => screen.findByRole('row', { name: new RegExp(`^${code} `) });

const codesShown = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0]?.textContent);

const chooseFilter = async (option: string) => {
  await userEvent.click(screen.getByRole('combobox', { name: 'Hiện:' }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
};

const openEdit = async (code: string) => {
  await userEvent.click(within(await rowOf(code)).getByRole('button', { name: /Sửa/ }));
  return screen.findByRole('dialog', { name: `Sửa dòng tra tài khoản MISA cũ ${code}` });
};

const pickAccount = async (dialog: HTMLElement, code: string) => {
  const field = within(dialog).getByRole('combobox', { name: /Tài khoản Finny/ });
  await userEvent.clear(field);
  await userEvent.type(field, code);
  await userEvent.click(await within(dialog).findByRole('option', { name: new RegExp(code) }));
};

const save = async (dialog: HTMLElement) =>
  userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

const editRow = async (code: string, finnyCode: string) => {
  const dialog = await openEdit(code);
  await pickAccount(dialog, finnyCode);
  await save(dialog);
};

const refuseSave = (body: object, status: number) =>
  server.use(
    http.patch('*/api/backend/misa-accounts/:id', () => HttpResponse.json(body, { status })),
  );

describe('Danh mục › Bảng tra tài khoản MISA cũ (FIN-02 UC 4.6)', () => {
  beforeEach(() => {
    stubModalDialogs();
    // jsdom has none; the list of the lookup and the selected row are brought into view.
    Element.prototype.scrollIntoView = vi.fn();
    writer.toFile.mockReset().mockResolvedValue(undefined);
  });

  afterEach(() => {
    onlineManager.setOnline(true);
  });

  describe('the list (bước 1, 2)', () => {
    it('H01, H21 counts and shows first the rows without an account, then the others by code', async () => {
      renderLookup();

      expect(await screen.findByText('3 dòng chưa có tài khoản Finny')).toBeInTheDocument();
      expect(codesShown()).toEqual(['229', '334', '5118', '1122', '3385']);
      expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
        'Tài khoản MISA cũ',
        'Tên tài khoản MISA cũ',
        'Tài khoản Finny',
        'Tên tài khoản Finny',
        'Người sửa',
        'Thời điểm sửa',
        '',
      ]);
      expect(within(await rowOf('5118')).getByText('Chưa có tài khoản Finny')).toBeInTheDocument();
      expect(screen.getByPlaceholderText('Tìm theo mã hoặc tên tài khoản')).toBeInTheDocument();
    });

    it('E22 writes the day before the time, in Vietnam time', async () => {
      renderLookup();

      expect(within(await rowOf('3385')).getByText('08/01/2027 09:15')).toBeInTheDocument();
    });

    it('H03, R27 searches as one types; nothing found says so, the count staying', async () => {
      renderLookup();
      await rowOf('5118');

      await userEvent.type(screen.getByRole('searchbox'), 'bao hiem that');
      await waitFor(() => expect(codesShown()).toEqual(['3385']));
      await userEvent.type(screen.getByRole('searchbox'), 'zzz');

      expect(await screen.findByText(EMPTY)).toBeInTheDocument();
      expect(screen.getByText('3 dòng chưa có tài khoản Finny')).toBeInTheDocument();
    });

    it('H05, H11 filters the rows without an account, and those somebody changed', async () => {
      renderLookup();
      await rowOf('5118');

      await chooseFilter('Chưa có tài khoản Finny');
      await waitFor(() => expect(codesShown()).toEqual(['229', '334', '5118']));
      await chooseFilter('Đã sửa');
      await waitFor(() => expect(codesShown()).toEqual(['3385']));
    });

    it('E01, E02, E04 pages by 50, keeps the page in range, sorts from page one', async () => {
      const rows = Array.from({ length: 118 }, (_, index) =>
        makeMisaAccount({ code: String(1000 + index), name: `MISA ${1000 + index}` }),
      );
      renderLookup({ rows, route: `${ROUTE}?page=4` });

      await rowOf('1100');
      expect(codesShown()).toHaveLength(18);
      await userEvent.click(screen.getByRole('button', { name: /^Tài khoản MISA cũ/ }));
      await waitFor(() => expect(codesShown()[0]).toBe('1000'));
      await userEvent.click(screen.getByRole('button', { name: /^Tài khoản MISA cũ/ }));
      await waitFor(() => expect(codesShown()[0]).toBe('1117'));
      expect(codesShown()).toHaveLength(50);
    });

    it('E19 says every row has an account once none is left', async () => {
      renderLookup({ rows: [M1122, M3385] });

      expect(await screen.findByText('Mọi dòng đã có tài khoản Finny')).toBeInTheDocument();
    });

    it('R49 says the network failed, and reads again on "Tải lại"', async () => {
      renderLookup();
      server.use(
        http.get('*/api/backend/misa-accounts', () => HttpResponse.error(), { once: true }),
      );

      expect(
        await screen.findByText('Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại'),
      ).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Tải lại' }));

      expect(await rowOf('5118')).toBeInTheDocument();
    });
  });

  describe('who sees what (3c, QT-63)', () => {
    it('E07 a viewer sees the rows and no button', async () => {
      renderLookup({ actions: [View] });

      await rowOf('5118');
      expect(screen.queryByRole('button', { name: /Sửa dòng/ })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Xuất ra Excel' })).not.toBeInTheDocument();
    });

    it('E08 an editor without "Xuất dữ liệu" edits, and exports nothing', async () => {
      renderLookup({ actions: [View, Update] });

      await rowOf('5118');
      expect(screen.getAllByRole('button', { name: /Sửa dòng/ })).toHaveLength(5);
      expect(screen.queryByRole('button', { name: 'Xuất ra Excel' })).not.toBeInTheDocument();
    });

    it('E10 an inactive company is only looked at', async () => {
      renderLookup({ isActive: false });

      await rowOf('5118');
      expect(screen.queryByRole('button', { name: /Sửa dòng/ })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Xuất ra Excel' })).not.toBeInTheDocument();
    });

    it('R19 without View, "Danh mục" has no entry and the page says so', async () => {
      server.use(
        http.post('*/api/backend/access/screen-checks', () =>
          HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 }),
        ),
      );
      renderLookup({ actions: [] });

      expect(
        await screen.findByText('Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên'),
      ).toBeInTheDocument();
    });

    it('H01 opens from the group "Tài khoản" of "Danh mục"', async () => {
      const { router } = renderLookup({ route: '/catalogs' });

      const group = await screen.findByRole('region', { name: 'Tài khoản' });
      await userEvent.click(
        within(group).getByRole('link', { name: 'Bảng tra tài khoản MISA cũ' }),
      );

      await waitFor(() => expect(router.state.location.pathname).toBe(ROUTE));
    });
  });

  describe('Sửa (bước 3, 4)', () => {
    it('H06 saves the account, says so, selects the row and counts again', async () => {
      const { db } = renderLookup();

      await editRow('5118', '5111');

      expect(
        await screen.findByText('Đã đổi dòng tra tài khoản MISA cũ 5118 sang tài khoản Finny 5111'),
      ).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      const row = await rowOf('5118');
      expect(row).toHaveAttribute('aria-selected', 'true');
      expect(within(row).getByText('Kế toán trưởng')).toBeInTheDocument();
      expect(screen.getByText('2 dòng chưa có tài khoản Finny')).toBeInTheDocument();
      expect(db.saves).toEqual([{ finnyAccountId: 'a-5111', expectedUpdatedAt: M5118.updatedAt }]);
    });

    it('H07, H22, H24 offers the accounts that can be chosen, and says which', async () => {
      renderLookup({
        chart: [
          ...CHART,
          makeAccount({ id: 'a-112', code: '112', isPostable: false }),
          makeAccount({ id: 'a-64171', code: '64171', isOwn: true }),
        ],
      });
      const dialog = await openEdit('5118');

      const field = within(dialog).getByRole('combobox');
      expect(field).toHaveAttribute('placeholder', 'Chọn tài khoản Finny');
      await userEvent.click(field);

      expect(await within(dialog).findAllByRole('option')).toHaveLength(CHART.length);
      expect(
        within(dialog).getByText('Chỉ liệt kê tài khoản dùng chung chi tiết nhất đang dùng'),
      ).toBeInTheDocument();
    });

    it('E13 saves the same account again when nothing was changed', async () => {
      const { db } = renderLookup();

      await save(await openEdit('1122'));

      expect(await screen.findByText(/1122 sang tài khoản Finny 1122$/)).toBeInTheDocument();
      expect(db.saves).toHaveLength(1);
    });

    it('E14, E43 under "Chưa có tài khoản Finny" the row leaves, the next one is selected', async () => {
      renderLookup({ route: `${ROUTE}?show=MISSING` });

      await editRow('229', '2291');
      await waitFor(() => expect(codesShown()).toEqual(['334', '5118']));
      expect(await rowOf('334')).toHaveAttribute('aria-selected', 'true');
      expect(screen.getByText(/229 sang tài khoản Finny 2291$/)).toBeInTheDocument();
      expect(screen.getByRole('combobox', { name: 'Hiện:' })).toHaveTextContent(
        'Chưa có tài khoản Finny',
      );

      await editRow('5118', '5111');
      await waitFor(() => expect(codesShown()).toEqual(['334']));
      expect(await rowOf('334')).toHaveAttribute('aria-selected', 'true');
    });

    it('E14 skips a row someone else gave an account meanwhile', async () => {
      const { db } = renderLookup({ route: `${ROUTE}?show=MISSING` });
      const dialog = await openEdit('229');
      db.rows = db.rows.map((row) =>
        row.code === '334' ? { ...row, finnyAccount: makeMisaTarget('3341') } : row,
      );

      await pickAccount(dialog, '2291');
      await save(dialog);

      await waitFor(() => expect(codesShown()).toEqual(['5118']));
      expect(await rowOf('5118')).toHaveAttribute('aria-selected', 'true');
    });

    it('keeps what was saved when reading the lookup again fails, and edits from it', async () => {
      const { db } = renderLookup();
      const dialog = await openEdit('5118');
      server.use(http.get('*/api/backend/misa-accounts', () => HttpResponse.error()));

      await pickAccount(dialog, '5111');
      await save(dialog);

      expect(await screen.findByText(/5118 sang tài khoản Finny 5111$/)).toBeInTheDocument();
      expect(within(await rowOf('5118')).getByText('5111')).toBeInTheDocument();
      expect(screen.getByText('2 dòng chưa có tài khoản Finny')).toBeInTheDocument();
      await editRow('5118', '5113');
      await waitFor(() => expect(db.saves).toHaveLength(2));
      expect(db.saves[1]?.expectedUpdatedAt).toBe('2027-01-09T02:00:00.000Z');
    });

    it('E44 the last one leaves the list empty', async () => {
      renderLookup({ rows: [M1122, M5118], route: `${ROUTE}?show=MISSING` });

      await editRow('5118', '5111');

      expect(await screen.findByText(EMPTY)).toBeInTheDocument();
      expect(screen.getByText(/5118 sang tài khoản Finny 5111$/)).toBeInTheDocument();
      expect(screen.getByText('Mọi dòng đã có tài khoản Finny')).toBeInTheDocument();
    });

    it('E15 under "Đã sửa" the row stays and is selected', async () => {
      renderLookup({ route: `${ROUTE}?show=EDITED` });

      await editRow('3385', '3341');

      await screen.findByText(/3385 sang tài khoản Finny 3341$/);
      expect(await rowOf('3385')).toHaveAttribute('aria-selected', 'true');
    });

    it('E42 shows an account no longer offered, and lets another be chosen', async () => {
      const stopped = makeAccount({
        id: 'a-5112',
        code: '5112',
        status: ECatalogStatus.Inactive,
      });
      const row = { ...M5118, finnyAccount: makeMisaTarget('5112') };
      renderLookup({ rows: [row], chart: [...CHART, stopped] });
      const dialog = await openEdit('5118');
      const field = within(dialog).getByRole('combobox');

      expect(field).toHaveValue('5112');
      await userEvent.click(field);
      expect(await within(dialog).findByRole('option', { name: /5111/ })).toBeInTheDocument();
      expect(within(dialog).queryByRole('option', { name: /5112/ })).not.toBeInTheDocument();
      await pickAccount(dialog, '5113');
      await save(dialog);

      expect(await screen.findByText(/5118 sang tài khoản Finny 5113$/)).toBeInTheDocument();
    });
  });

  describe('Lưu refused', () => {
    const REQUIRED = 'Chưa có tài khoản Finny cho dòng 3385. Hãy chọn tài khoản Finny';

    it('R01, R02 3b marks an empty account in red and sends nothing', async () => {
      const { db } = renderLookup();
      const dialog = await openEdit('3385');
      const field = within(dialog).getByRole('combobox');

      await userEvent.clear(field);
      await save(dialog);

      expect(await within(dialog).findByText(REQUIRED)).toBeInTheDocument();
      expect(field).toHaveAttribute('aria-invalid', 'true');
      expect(db.saves).toEqual([]);
    });

    it('R05, R11 3a stays under the account, naming the one chosen, until it changes', async () => {
      renderLookup();
      const dialog = await openEdit('5118');
      refuseSave(
        {
          code: EApiErrorCode.FieldsRejected,
          fieldErrors: [
            { field: 'finnyAccountId', code: EApiErrorCode.MisaAccountFinnyUnusable, mentions: [] },
          ],
        },
        400,
      );
      const refusal =
        'Tài khoản Finny 5113 không dùng được. Hãy chọn tài khoản chi tiết nhất đang dùng';

      await pickAccount(dialog, '5113');
      await save(dialog);

      expect(await within(dialog).findByText(refusal)).toBeInTheDocument();
      expect(within(dialog).getByRole('combobox')).toHaveAttribute('aria-invalid', 'true');
      await pickAccount(dialog, '5111');
      expect(within(dialog).queryByText(refusal)).not.toBeInTheDocument();
    });

    it('R13 says who changed the row since', async () => {
      renderLookup();
      const dialog = await openEdit('5118');
      refuseSave(
        {
          code: EApiErrorCode.MisaAccountChanged,
          mentions: ['5118', 'Trần Kế Toán', ECompanyRole.Accountant, '2027-01-12T03:05:00.000Z'],
        },
        409,
      );

      await pickAccount(dialog, '5113');
      await save(dialog);

      expect(
        await within(dialog).findByText(
          'Dòng tra tài khoản MISA cũ 5118 đã được Trần Kế Toán, Kế toán, đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
        ),
      ).toBeInTheDocument();
    });

    it('R50 keeps the choice when the network fails, and sends it once', async () => {
      renderLookup();
      const dialog = await openEdit('5118');
      const sent = vi.fn();
      server.use(
        http.patch('*/api/backend/misa-accounts/:id', () => {
          sent();
          return HttpResponse.error();
        }),
      );

      await pickAccount(dialog, '5111');
      await save(dialog);

      expect(
        await within(dialog).findByText(
          'Không kết nối được tới Finny. Dữ liệu chưa được lưu. Hãy kiểm tra mạng rồi bấm Lưu lại',
        ),
      ).toBeInTheDocument();
      expect(within(dialog).getByRole('combobox')).toHaveValue('5111');
      expect(sent).toHaveBeenCalledTimes(1);
    });
  });

  it('says the accounts could not be read, and reads them again on "Tải lại"', async () => {
    renderLookup();
    server.use(http.get('*/api/backend/accounts', () => HttpResponse.error(), { once: true }));
    const dialog = await openEdit('5118');

    expect(
      await within(dialog).findByText(
        'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại',
      ),
    ).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Tải lại' }));
    await pickAccount(dialog, '5111');

    expect(within(dialog).getByRole('combobox')).toHaveValue('5111');
    expect(within(dialog).queryByRole('button', { name: 'Tải lại' })).not.toBeInTheDocument();
  });

  it('asks for the accounts even when the browser says it is offline', async () => {
    renderLookup();
    await rowOf('5118');
    server.use(http.get('*/api/backend/accounts', () => HttpResponse.error()));
    onlineManager.setOnline(false);

    const dialog = await openEdit('5118');

    expect(
      await within(dialog).findByText(
        'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại',
      ),
    ).toBeInTheDocument();
  });

  describe('leaving the dialog (QT-93 i)', () => {
    it('H20 closes at once when nothing was chosen', async () => {
      renderLookup();
      const dialog = await openEdit('5118');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

      await openEdit('5118');
      await userEvent.keyboard('{Escape}');
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });

    it('E20, E21 asks first once an account was chosen', async () => {
      const { db } = renderLookup();
      const dialog = await openEdit('5118');
      await pickAccount(dialog, '5111');

      await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy' }));
      expect(await screen.findByText('Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?')).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Ở lại' }));
      expect(within(dialog).getByRole('combobox')).toHaveValue('5111');

      await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy' }));
      await userEvent.click(await screen.findByRole('button', { name: 'Vẫn rời đi' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(db.saves).toEqual([]);
    });
  });

  describe('Xuất ra Excel (bước 5)', () => {
    const exportFile = async () =>
      userEvent.click(await screen.findByRole('button', { name: 'Xuất ra Excel' }));

    it('H12, H13 writes the rows on screen, has it logged, and says how many', async () => {
      const { db } = renderLookup({ route: `${ROUTE}?show=MISSING&q=33` });

      await exportFile();

      expect(await screen.findByText('Đã xuất 1 dòng tra ra Excel')).toBeInTheDocument();
      expect(writer.toFile).toHaveBeenCalledTimes(1);
      expect(db.logged).toEqual(['?q=33&show=MISSING']);
    });

    it('has nothing logged once another user logged in on the tab (FIN-01 QT-08 d)', async () => {
      const { db } = renderLookup();
      const button = await screen.findByRole('button', { name: 'Xuất ra Excel' });
      let userId = 'u-1';
      const stop = setSessionUserReader(() => userId);
      writer.toFile.mockImplementationOnce(async () => {
        userId = 'u-2';
      });

      await userEvent.click(button);

      await waitFor(() => expect(writer.toFile).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(button).toBeEnabled());
      expect(db.logged).toEqual([]);
      stop();
    });

    it('R25 writes no file for a filter without a row', async () => {
      const { db } = renderLookup({ rows: [M5118], route: `${ROUTE}?show=EDITED` });

      await exportFile();

      expect(
        await screen.findByText('Không có dòng tra nào để xuất. Hãy đổi bộ lọc'),
      ).toBeInTheDocument();
      expect(writer.toFile).not.toHaveBeenCalled();
      expect(db.logged).toEqual([]);
    });

    it.each([
      [
        'the network fails',
        () => HttpResponse.error(),
        'Không kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.',
      ],
      [
        'the rows changed meanwhile',
        () => HttpResponse.json({ code: EApiErrorCode.MisaAccountExportEmpty }, { status: 409 }),
        'Đã có lỗi xảy ra. Vui lòng thử lại.',
      ],
      [
        'the permission was taken away',
        () => HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 }),
        'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên',
      ],
    ])(
      'a file written but not logged since %s is not told as a failed file',
      async (_, answer, text) => {
        renderLookup();
        server.use(http.post('*/api/backend/misa-accounts/export/done', answer));

        await exportFile();

        expect(await screen.findByText(text)).toBeInTheDocument();
        expect(writer.toFile).toHaveBeenCalledTimes(1);
        expect(screen.queryByText(/^Xuất tệp không thành công/)).not.toBeInTheDocument();
        expect(screen.queryByText(/^Đã xuất/)).not.toBeInTheDocument();
      },
    );

    it('R26 says the file failed, and has nothing logged', async () => {
      const { db } = renderLookup();
      writer.toFile.mockRejectedValueOnce(new Error('disk'));

      await exportFile();

      expect(await screen.findByText('Xuất tệp không thành công. Hãy thử lại')).toBeInTheDocument();
      expect(db.logged).toEqual([]);
    });
  });
});
