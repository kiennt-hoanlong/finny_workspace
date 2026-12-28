import {
  EAccountTermSplit,
  EApiErrorCode,
  EBalanceNature,
  EPermissionAction,
  EReportLineMethod,
  EReportSign,
  EReportTemplate,
  EReportTerm,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  makeAccount,
  makeReportLine,
  makeReportLineAccount,
  renderFin02App,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { routes } from '../router';

import type { IAccountView, IReportLine, IReportLineAccount } from '@finny/shared';

const { View, Create, Update, Delete } = EPermissionAction;
const ROUTE = '/catalogs/report-lines';

const B01 = [
  makeReportLine({
    id: 'rl-100',
    code: '100',
    name: 'A - TÀI SẢN NGẮN HẠN',
    isTotal: true,
    formula: '110 + 130',
    isAssignable: false,
  }),
  makeReportLine({ parentId: 'rl-100' }),
  makeReportLine({
    id: 'rl-122',
    code: '122',
    name: '2. Dự phòng giảm giá',
    parentId: 'rl-100',
    isNegative: true,
    accountCount: 1,
  }),
];
const B02 = [
  makeReportLine({
    id: 'rl-b02-01',
    template: EReportTemplate.B02,
    code: '01',
    name: '1. Doanh thu bán hàng',
    accountCount: 1,
  }),
];
const B03 = [
  makeReportLine({
    id: 'rl-b03-02',
    template: EReportTemplate.B03,
    code: '02',
    name: '2. Tiền chi trả cho người cung cấp',
    accountCount: 1,
    isAssignable: false,
  }),
  makeReportLine({
    id: 'rl-b03-60',
    template: EReportTemplate.B03,
    code: '60',
    name: 'Tiền và tương đương tiền đầu kỳ',
    isAssignable: false,
  }),
];
const G1 = makeReportLineAccount();
const SEEDED = makeReportLineAccount({
  id: 'rla-511',
  account: { id: 'acc-511', code: '511', name: 'Doanh thu' },
  method: EReportLineMethod.CreditTurnoverExclClosing,
  term: EReportTerm.None,
  isSeeded: true,
});
const CASH = makeReportLineAccount({
  id: 'rla-cash',
  account: null,
  method: EReportLineMethod.CashFlowLine,
  term: EReportTerm.None,
  isSeeded: true,
});
const ACCOUNTS = [
  makeAccount({ id: 'acc-111', code: '111', name: 'Tiền mặt', parentId: null }),
  makeAccount({
    id: 'acc-131',
    code: '131',
    name: 'Phải thu của khách hàng',
    parentId: null,
    balanceNature: EBalanceNature.Both,
    termSplit: EAccountTermSplit.Split,
  }),
  makeAccount({ id: 'acc-511', code: '511', name: 'Doanh thu', parentId: null }),
  makeAccount({ id: 'acc-911', code: '911', name: 'Xác định kết quả', parentId: null }),
];

interface IDb {
  lines: IReportLine[];
  rows: Record<string, IReportLineAccount[]>;
  sent: { method: string; url: string; body: unknown }[];
}

/** The backend of the screen: answers `db`; the test answers the writes it checks. */
const renderLines = (
  query = '',
  options: {
    actions?: EPermissionAction[];
    rows?: Record<string, IReportLineAccount[]>;
    accounts?: IAccountView[];
  } = {},
) => {
  const db: IDb = {
    lines: [...B01, ...B02, ...B03],
    rows: { 'rl-b02-01': [SEEDED], 'rl-b03-02': [CASH], ...options.rows },
    sent: [],
  };
  server.use(
    http.get('*/api/backend/report-lines', ({ request }) => {
      const template = new URL(request.url).searchParams.get('template');
      return HttpResponse.json(db.lines.filter((line) => line.template === template));
    }),
    http.get('*/api/backend/report-lines/:lineId/accounts', ({ params }) =>
      HttpResponse.json(db.rows[String(params.lineId)] ?? []),
    ),
    http.get('*/api/backend/accounts', () => HttpResponse.json(options.accounts ?? ACCOUNTS)),
  );
  renderFin02App({
    routes,
    route: `${ROUTE}${query}`,
    actions: options.actions ?? [View, Create, Update, Delete],
  });
  return db;
};

/** Answers `method` on the rows of a line with `saved`, keeps what was sent. */
const answerWrite = (db: IDb, method: 'post' | 'patch' | 'delete', saved: IReportLineAccount[]) => {
  server.use(
    http[method]('*/api/backend/report-lines/:lineId/accounts*', async ({ params, request }) => {
      const text = await request.text();
      db.sent.push({
        method: request.method,
        url: request.url,
        body: text === '' ? null : JSON.parse(text),
      });
      const lineId = String(params.lineId);
      Object.assign(db, {
        rows: { ...db.rows, [lineId]: saved },
        lines: db.lines.map((line) =>
          line.id === lineId ? { ...line, accountCount: saved.length } : line,
        ),
      });
      const [first] = saved;
      return method === 'delete'
        ? new HttpResponse(null, { status: 204 })
        : HttpResponse.json(first, { status: method === 'post' ? 201 : 200 });
    }),
  );
};

const refuseWrite = (method: 'post' | 'patch', code: EApiErrorCode, mentions: string[] = []) =>
  server.use(
    http[method]('*/api/backend/report-lines/:lineId/accounts*', () =>
      HttpResponse.json({ code, message: 'refused', mentions }, { status: 409 }),
    ),
  );

const lineRow = async (code: string) => screen.findByRole('row', { name: new RegExp(`^${code} `) });
const press = async (name: string, inside: HTMLElement = document.body) =>
  userEvent.click(within(inside).getByRole('button', { name }));
const openAdd = async (title = 'Thêm dòng') => {
  await userEvent.click(await screen.findByRole('button', { name: 'Thêm dòng' }));
  return screen.findByRole('dialog', { name: title });
};
const pickAccount = async (dialog: HTMLElement, field: string, code: string) => {
  await userEvent.click(within(dialog).getByRole('combobox', { name: field }));
  await userEvent.click(await screen.findByRole('option', { name: new RegExp(`^${code}`) }));
};
const choose = async (dialog: HTMLElement, field: string, option: string) => {
  await userEvent.click(within(dialog).getByRole('combobox', { name: field }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
};
const optionsOf = async (dialog: HTMLElement, field: string): Promise<string[]> => {
  await userEvent.click(within(dialog).getByRole('combobox', { name: field }));
  const names = (await screen.findAllByRole('option')).map((option) => option.textContent);
  await userEvent.keyboard('{Escape}');
  return names;
};

describe('Danh mục › Chỉ tiêu báo cáo (FIN-02 UC 4.5)', () => {
  beforeEach(() => {
    stubModalDialogs();
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('H05 shows the tree of B01 with its columns, and no way to change a line', async () => {
    renderLines();

    const total = await lineRow('100');
    expect(within(total).getByText('110 + 130')).toBeInTheDocument();
    expect(within(await lineRow('122')).getByText('Ghi âm')).toBeInTheDocument();
    expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
      'Mã số',
      'Chỉ tiêu',
      'Dòng tổng',
      'Công thức',
      'Ghi âm',
      'Số dòng tài khoản đã gắn',
    ]);
    expect(screen.queryByRole('button', { name: 'Thêm dòng' })).not.toBeInTheDocument();
  });

  it('H12, E05 searches without marks, and says when nothing matches', async () => {
    renderLines('?q=tien%20do');

    expect(await lineRow('134')).toBeInTheDocument();
    expect(screen.queryByRole('row', { name: /^122 / })).not.toBeInTheDocument();
    const search = screen.getByRole('searchbox', { name: 'Tìm theo mã số, tên chỉ tiêu' });
    await userEvent.clear(search);
    await userEvent.type(search, 'zzz');
    expect(
      await screen.findByText('Không tìm thấy chỉ tiêu phù hợp. Hãy đổi từ khóa hoặc bộ lọc'),
    ).toBeInTheDocument();
  });

  it('H07 shows the rows of the line pressed', async () => {
    renderLines('?template=B02');

    await userEvent.click(await lineRow('01'));

    const row = await screen.findByRole('row', { name: /^511 / });
    expect(within(row).getByText('Phát sinh Có không kể kết chuyển')).toBeInTheDocument();
    expect(within(row).getByText('Không tách')).toBeInTheDocument();
    expect(within(row).getByRole('button', { name: 'Sửa' })).toBeInTheDocument();
  });

  it('says the rows could not be read, and reads them again on "Tải lại" (MSG-CHUNG-35)', async () => {
    renderLines('?template=B02&line=01');
    server.use(
      http.get('*/api/backend/report-lines/:lineId/accounts', () => HttpResponse.error(), {
        once: true,
      }),
    );

    expect(
      await screen.findByText('Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Dữ liệu chưa được lưu/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Tải lại' }));

    expect(await screen.findByRole('row', { name: /^511 / })).toBeInTheDocument();
  });

  it('opens the form on "Tải lại" once the chart is read (MSG-CHUNG-35)', async () => {
    renderLines('?template=B02&line=01');
    await screen.findByRole('row', { name: /^511 / });
    server.use(http.get('*/api/backend/accounts', () => HttpResponse.error(), { once: true }));

    await userEvent.click(screen.getByRole('button', { name: 'Thêm dòng' }));
    const failed = await screen.findByRole('dialog');
    expect(failed).toHaveTextContent(
      'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại',
    );
    await userEvent.click(within(failed).getByRole('button', { name: 'Tải lại' }));

    expect(await screen.findByRole('button', { name: 'Lưu' })).toBeEnabled();
  });

  it('H08, H23 shows the one row of a B03 line, read only, and the way to the mapping', async () => {
    renderLines('?template=B03&line=02');

    const row = await screen.findByRole('row', { name: /^111; 112; 113 / });
    expect(
      within(row).getByText('Theo chỉ tiêu lưu chuyển tiền trên dòng tiền'),
    ).toBeInTheDocument();
    expect(within(row).queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Thêm dòng' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Bảng nối chỉ tiêu lưu chuyển tiền' })).toHaveAttribute(
      'href',
      '/catalogs/cash-flow-mappings',
    );
  });

  it('H09 says where line 60 of B03 takes its figure', async () => {
    renderLines('?template=B03&line=60');

    expect(
      await screen.findByText(
        'Chỉ tiêu 60 lấy Dư Nợ đầu kỳ của các tài khoản gắn vào chỉ tiêu 110 của B01',
      ),
    ).toBeInTheDocument();
  });

  it('H10, H20 says a line has no row, and how to add one only to who may', async () => {
    renderLines('?line=134');
    expect(
      await screen.findByText('Chỉ tiêu 134 chưa có dòng gắn tài khoản. Bấm Thêm dòng để gắn'),
    ).toBeInTheDocument();
  });

  it('H20 shows no write button to a user holding only View', async () => {
    renderLines('?line=134', { actions: [View], rows: {} });

    expect(await screen.findByText('Chỉ tiêu 134 chưa có dòng gắn tài khoản')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Thêm dòng' })).not.toBeInTheDocument();
  });

  it('H11 shows the formula of a total line, and no way to add a row', async () => {
    renderLines('?line=100');

    expect(await screen.findByText('Công thức: 110 + 130')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Thêm dòng' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Bấm Thêm dòng để gắn/)).not.toBeInTheDocument();
  });

  it('H14 adds a row and counts it on the line', async () => {
    const db = renderLines('?line=134');
    answerWrite(db, 'post', [G1]);
    const dialog = await openAdd();

    expect(within(dialog).getByLabelText('Chỉ tiêu')).toHaveValue(
      'B01 · 134 Phải thu theo tiến độ hợp đồng xây dựng',
    );
    await pickAccount(dialog, 'Tài khoản', '131');
    await choose(dialog, 'Cách lấy số', 'Tổng dư Nợ chi tiết theo đối tác');
    await choose(dialog, 'Dấu', 'Cộng');
    await choose(dialog, 'Kỳ hạn', 'Ngắn hạn');
    await press('Lưu', dialog);

    expect(
      await screen.findByText('Đã thêm dòng gắn tài khoản 131 vào chỉ tiêu 134 của B01'),
    ).toBeInTheDocument();
    expect(db.sent[0]?.body).toEqual({
      accountId: 'acc-131',
      method: EReportLineMethod.DebitBalanceByPartner,
      contraAccountId: null,
      sign: EReportSign.Plus,
      term: EReportTerm.Short,
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(async () => {
      expect(within(await lineRow('134')).getByText('1')).toBeInTheDocument();
    });
  });

  it('E08, E12, US-13 H05 offers the methods and terms the account takes', async () => {
    renderLines('?line=134');
    const dialog = await openAdd();

    await pickAccount(dialog, 'Tài khoản', '131');
    expect(await optionsOf(dialog, 'Cách lấy số')).toHaveLength(11);
    expect(
      within(dialog).getByText(
        'Tài khoản 131 là tài khoản lưỡng tính: chỉ chọn được cách lấy số chi tiết theo đối tác hoặc từng đối tượng',
      ),
    ).toBeInTheDocument();
    expect(await optionsOf(dialog, 'Kỳ hạn')).toEqual([
      'Chọn kỳ hạn',
      'Ngắn hạn',
      'Dài hạn',
      'Không tách',
    ]);
    await pickAccount(dialog, 'Tài khoản', '111');
    expect(await optionsOf(dialog, 'Cách lấy số')).toHaveLength(18);
    expect(await optionsOf(dialog, 'Kỳ hạn')).toEqual(['Chọn kỳ hạn', 'Không tách']);
  });

  describe('US-13: what is offered follows the account itself, whatever its number', () => {
    const dual = { balanceNature: EBalanceNature.Both, parentId: null };
    const CHART = [
      makeAccount({ id: 'acc-112', code: '112', parentId: null }),
      makeAccount({ id: 'acc-1282', code: '1282', termSplit: EAccountTermSplit.Split }),
      makeAccount({
        id: 'acc-1288',
        code: '1288',
        termSplit: EAccountTermSplit.SplitWithCashEquivalent,
      }),
      makeAccount({ id: 'acc-1311', code: '1311', ...dual }),
      makeAccount({ id: 'acc-1381', code: '1381' }),
      makeAccount({ id: 'acc-3383', code: '3383', ...dual, balanceBySubAccount: true }),
      makeAccount({ id: 'acc-1388', code: '1388', ...dual, termSplit: EAccountTermSplit.Split }),
    ];
    const openForm = async () => {
      renderLines('?line=134', { accounts: CHART });
      return openAdd();
    };
    const BY_SUB_ACCOUNT = 'Tổng dư Nợ từng tài khoản chi tiết';

    it('H06, E19, E20, E17 the methods', async () => {
      const dialog = await openForm();

      await pickAccount(dialog, 'Tài khoản', '3383');
      const methods = await optionsOf(dialog, 'Cách lấy số');
      expect(methods).toHaveLength(13);
      expect(methods).toContain(BY_SUB_ACCOUNT);
      expect(
        within(dialog).getByText(
          'Tài khoản 3383 là tài khoản lưỡng tính: chỉ chọn được cách lấy số chi tiết theo đối tác, từng đối tượng hoặc từng tài khoản chi tiết',
        ),
      ).toBeInTheDocument();
      await pickAccount(dialog, 'Tài khoản', '1311');
      expect(await optionsOf(dialog, 'Cách lấy số')).toHaveLength(11);
      await pickAccount(dialog, 'Tài khoản', '1381');
      expect(await optionsOf(dialog, 'Cách lấy số')).toHaveLength(18);
      expect(within(dialog).queryByText(/là tài khoản lưỡng tính/)).not.toBeInTheDocument();
    });

    it('H07 the terms, filled in when there is only one', async () => {
      const dialog = await openForm();

      await pickAccount(dialog, 'Tài khoản', '1282');
      expect(await optionsOf(dialog, 'Kỳ hạn')).toEqual([
        'Chọn kỳ hạn',
        'Ngắn hạn',
        'Dài hạn',
        'Không tách',
      ]);
      await pickAccount(dialog, 'Tài khoản', '1288');
      expect(await optionsOf(dialog, 'Kỳ hạn')).toContain('Tương đương tiền');
      await pickAccount(dialog, 'Tài khoản', '112');
      expect(await optionsOf(dialog, 'Kỳ hạn')).toEqual(['Chọn kỳ hạn', 'Không tách']);
      expect(within(dialog).getByRole('combobox', { name: 'Kỳ hạn' })).toHaveTextContent(
        'Không tách',
      );
    });

    it('E22 another account clears the choice it does not take', async () => {
      const dialog = await openForm();
      const choiceOf = (field: string) => within(dialog).getByRole('combobox', { name: field });

      await pickAccount(dialog, 'Tài khoản', '1288');
      await choose(dialog, 'Kỳ hạn', 'Tương đương tiền');
      await pickAccount(dialog, 'Tài khoản', '1282');
      expect(choiceOf('Kỳ hạn')).toHaveTextContent('Chọn kỳ hạn');

      await pickAccount(dialog, 'Tài khoản', '3383');
      await choose(dialog, 'Cách lấy số', BY_SUB_ACCOUNT);
      await pickAccount(dialog, 'Tài khoản', '1388');
      expect(choiceOf('Cách lấy số')).toHaveTextContent('Chọn cách lấy số');
    });
  });

  it('E11, H15 asks for a contra account on B02 with a turnover only, and drops it after', async () => {
    const db = renderLines('?template=B02&line=01');
    answerWrite(db, 'post', [SEEDED]);
    const dialog = await openAdd();
    await pickAccount(dialog, 'Tài khoản', '111');
    await choose(dialog, 'Cách lấy số', 'Dư Nợ');
    expect(within(dialog).queryByLabelText('Tài khoản đối ứng')).not.toBeInTheDocument();
    await choose(dialog, 'Cách lấy số', 'Phát sinh Có');
    await pickAccount(dialog, 'Tài khoản đối ứng', '911');
    await choose(dialog, 'Cách lấy số', 'Dư Có');
    await choose(dialog, 'Dấu', 'Cộng');
    await press('Lưu', dialog);

    await waitFor(() => expect(db.sent).toHaveLength(1));
    expect(db.sent[0]?.body).toMatchObject({ method: 'CREDIT_BALANCE', contraAccountId: null });
  });

  it('R56 marks every empty field and says the sentence of the first', async () => {
    const db = renderLines('?line=134');
    const dialog = await openAdd();

    await press('Lưu', dialog);

    expect(
      await within(dialog).findByText('Chưa chọn Tài khoản. Hãy chọn Tài khoản'),
    ).toBeInTheDocument();
    expect(within(dialog).queryByText(/Chưa chọn Cách lấy số/)).not.toBeInTheDocument();
    ['Tài khoản', 'Cách lấy số', 'Dấu', 'Kỳ hạn'].forEach((name) => {
      expect(within(dialog).getByRole('combobox', { name })).toHaveAttribute(
        'aria-invalid',
        'true',
      );
    });
    expect(db.sent).toEqual([]);
  });

  describe('US-22: a refused field is right again once it changes (FIN-01 mục 6 dòng 8)', () => {
    const openRow = async () => {
      renderLines('?line=134', { rows: { 'rl-134': [G1] } });
      await press('Sửa', await screen.findByRole('row', { name: /^131 / }));
      const dialog = await screen.findByRole('dialog', { name: 'Sửa dòng' });
      const isMarked = (name: string) =>
        within(dialog).getByRole('combobox', { name }).getAttribute('aria-invalid') === 'true';
      return { dialog, isMarked };
    };

    it('R06 drops the mark and the sentence of a stopped account (5c)', async () => {
      const { dialog, isMarked } = await openRow();
      refuseWrite('patch', EApiErrorCode.ReportLineAccountInactive, ['131', 'accountId']);
      await press('Lưu', dialog);
      const refusal = await within(dialog).findByText(/^Tài khoản 131 .*ngừng dùng/i);
      expect(isMarked('Tài khoản')).toBe(true);

      await pickAccount(dialog, 'Tài khoản', '511');

      expect(isMarked('Tài khoản')).toBe(false);
      expect(refusal).not.toBeInTheDocument();
      expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
    });

    it('E03 keeps the other refused field, with its own sentence', async () => {
      const { dialog, isMarked } = await openRow();
      refuseWrite('patch', EApiErrorCode.ReportLineAccountFieldRequired, ['method', 'term']);
      await press('Lưu', dialog);
      await within(dialog).findByText('Chưa chọn Cách lấy số. Hãy chọn Cách lấy số');
      expect(['Cách lấy số', 'Kỳ hạn'].map(isMarked)).toEqual([true, true]);

      await choose(dialog, 'Cách lấy số', 'Tổng dư Có chi tiết theo đối tác');

      expect(['Cách lấy số', 'Kỳ hạn'].map(isMarked)).toEqual([false, true]);
      expect(within(dialog).getByText('Chưa chọn Kỳ hạn. Hãy chọn Kỳ hạn')).toBeInTheDocument();
      expect(within(dialog).queryByText(/^Chưa chọn Cách lấy số/)).not.toBeInTheDocument();
    });

    it('E03 keeps the other refused field when the changed one is emptied', async () => {
      const { dialog, isMarked } = await openRow();
      refuseWrite('patch', EApiErrorCode.ReportLineAccountFieldRequired, ['method', 'term']);
      await press('Lưu', dialog);
      await within(dialog).findByText('Chưa chọn Cách lấy số. Hãy chọn Cách lấy số');

      await choose(dialog, 'Cách lấy số', 'Chọn cách lấy số');

      expect(['Cách lấy số', 'Kỳ hạn'].map(isMarked)).toEqual([true, true]);
    });

    it('E08 keeps a refusal of no field while another check marks a field (5a)', async () => {
      renderLines('?line=134');
      refuseWrite('post', EApiErrorCode.ReportLineAccountTaken);
      const dialog = await openAdd();
      await pickAccount(dialog, 'Tài khoản', '111');
      await choose(dialog, 'Cách lấy số', 'Dư Nợ');
      await choose(dialog, 'Dấu', 'Cộng');
      await press('Lưu', dialog);
      const taken = 'Dòng này đã có trong chỉ tiêu. Hãy sửa dòng đã có';
      await within(dialog).findByText(taken);

      // 131 does not take "Dư Nợ": the method is cleared and asked for.
      await pickAccount(dialog, 'Tài khoản', '131');

      expect(
        await within(dialog).findByText('Chưa chọn Cách lấy số. Hãy chọn Cách lấy số'),
      ).toBeInTheDocument();
      expect(within(dialog).getByText(taken)).toBeInTheDocument();
    });

    it('R09 an account or a method chosen after an empty "Lưu" is no longer said to be missing', async () => {
      renderLines('?line=134');
      const dialog = await openAdd();
      const isMarked = (name: string) =>
        within(dialog).getByRole('combobox', { name }).getAttribute('aria-invalid') === 'true';
      await press('Lưu', dialog);
      await within(dialog).findByText('Chưa chọn Tài khoản. Hãy chọn Tài khoản');

      // 511 takes one term only, filled in with the account.
      await pickAccount(dialog, 'Tài khoản', '511');

      expect(
        await within(dialog).findByText('Chưa chọn Cách lấy số. Hãy chọn Cách lấy số'),
      ).toBeInTheDocument();
      expect(within(dialog).queryByText(/^Chưa chọn Tài khoản/)).not.toBeInTheDocument();
      expect(['Tài khoản', 'Cách lấy số', 'Dấu', 'Kỳ hạn'].map(isMarked)).toEqual([
        false,
        true,
        true,
        false,
      ]);

      await choose(dialog, 'Cách lấy số', 'Phát sinh Có');

      expect(await within(dialog).findByText('Chưa chọn Dấu. Hãy chọn Dấu')).toBeInTheDocument();
      expect(isMarked('Cách lấy số')).toBe(false);
    });

    it('E07 marks nothing before the first "Lưu", even a choice the account takes away', async () => {
      renderLines('?line=134');
      const dialog = await openAdd();
      await pickAccount(dialog, 'Tài khoản', '111');
      await choose(dialog, 'Cách lấy số', 'Dư Nợ');

      await pickAccount(dialog, 'Tài khoản', '131');

      const method = within(dialog).getByRole('combobox', { name: 'Cách lấy số' });
      expect(method).toHaveTextContent('Chọn cách lấy số');
      ['Tài khoản', 'Cách lấy số', 'Dấu', 'Kỳ hạn'].forEach((name) =>
        expect(within(dialog).getByRole('combobox', { name })).not.toBeInvalid(),
      );
      expect(within(dialog).queryByText(/^Chưa chọn/)).not.toBeInTheDocument();
    });

    it('E04 keeps a refusal of no field above the buttons (5a)', async () => {
      const { dialog, isMarked } = await openRow();
      refuseWrite('patch', EApiErrorCode.ReportLineAccountTaken);
      await press('Lưu', dialog);
      const refusal = await within(dialog).findByText(
        'Dòng này đã có trong chỉ tiêu. Hãy sửa dòng đã có',
      );

      await choose(dialog, 'Dấu', 'Trừ');

      expect(refusal).toBeInTheDocument();
      expect(['Tài khoản', 'Cách lấy số', 'Dấu', 'Kỳ hạn'].map(isMarked)).not.toContain(true);
    });
  });

  it('H16 saves an edit with the time it read', async () => {
    const db = renderLines('?line=134', { rows: { 'rl-134': [G1] } });
    answerWrite(db, 'patch', [{ ...G1, sign: EReportSign.Minus }]);
    await press('Sửa', await screen.findByRole('row', { name: /^131 / }));
    const dialog = await screen.findByRole('dialog', { name: 'Sửa dòng' });

    await choose(dialog, 'Dấu', 'Trừ');
    await press('Lưu', dialog);

    expect(
      await screen.findByText('Đã lưu dòng gắn tài khoản 131 của chỉ tiêu 134'),
    ).toBeInTheDocument();
    expect(db.sent[0]?.body).toMatchObject({ sign: 'MINUS', expectedUpdatedAt: G1.updatedAt });
  });

  it('E17 keeps the form when someone else saved the row first (MSG-CHUNG-02)', async () => {
    renderLines('?line=134', { rows: { 'rl-134': [G1] } });
    refuseWrite('patch', EApiErrorCode.ReportLineAccountChanged, [
      '131',
      '134',
      'Trần Thị B',
      'ACCOUNTANT',
      '2027-01-12T03:05:00.000Z',
    ]);
    await press('Sửa', await screen.findByRole('row', { name: /^131 / }));
    const dialog = await screen.findByRole('dialog', { name: 'Sửa dòng' });

    await press('Lưu', dialog);

    expect(
      await within(dialog).findByText(
        'Dòng gắn tài khoản 131 của chỉ tiêu 134 đã được Trần Thị B, Kế toán, đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
      ),
    ).toBeInTheDocument();
  });

  it('H18 deletes an added row after the question, as it was read', async () => {
    const db = renderLines('?line=134', { rows: { 'rl-134': [G1] } });
    answerWrite(db, 'delete', []);
    await press('Xóa', await screen.findByRole('row', { name: /^131 / }));

    const question = await screen.findByRole('dialog', {
      name: 'Xóa dòng gắn tài khoản 131 khỏi chỉ tiêu 134?',
    });
    expect(within(question).getByText('Việc này không hoàn tác được')).toBeInTheDocument();
    await press('Xóa', question);

    expect(
      await screen.findByText('Đã xóa dòng gắn tài khoản 131 khỏi chỉ tiêu 134'),
    ).toBeInTheDocument();
    expect(new URL(db.sent[0]?.url ?? '').searchParams.get('expectedUpdatedAt')).toBe(G1.updatedAt);
  });

  it('R22 refuses to delete a preloaded row before asking (6a)', async () => {
    const db = renderLines('?template=B02&line=01');

    await press('Xóa', await screen.findByRole('row', { name: /^511 / }));

    expect(
      await screen.findByText(
        'Dòng gắn nạp sẵn không xóa được. Hãy sửa dòng này nếu cần đổi cách lấy số',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(db.sent).toEqual([]);
  });

  it('E19 asks before leaving a form with a choice made', async () => {
    renderLines('?line=134');
    const dialog = await openAdd();
    await pickAccount(dialog, 'Tài khoản', '131');

    await press('Hủy', dialog);

    expect(await screen.findByText('Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?')).toBeInTheDocument();
  });

  it('R25, R26 shows each button with its cell', async () => {
    renderLines('?line=134', { actions: [View, Update], rows: { 'rl-134': [G1] } });

    const row = await screen.findByRole('row', { name: /^131 / });
    expect(within(row).getByRole('button', { name: 'Sửa' })).toBeInTheDocument();
    expect(within(row).queryByRole('button', { name: 'Xóa' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Thêm dòng' })).not.toBeInTheDocument();
  });
});
