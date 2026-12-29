import { EApiErrorCode, ECashFlowClassification, EPermissionAction } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  makeAccount,
  makeCashFlowMapping,
  renderFin02App,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { routes } from '../router';

import type { ICashFlowLookup, ICashFlowMapping } from '@finny/shared';

const { View, Create, Update, Delete } = EPermissionAction;
const ROUTE = '/catalogs/cash-flow-mappings';

const ENTRY = { id: 'se-nv060', code: 'NV060', name: 'Trả tiền mua máy tính' };
const LINE_02 = { id: 'rl-02', code: '02', name: 'Tiền chi trả cho người cung cấp' };
const LINE_07 = { id: 'rl-07', code: '07', name: 'Tiền chi khác cho hoạt động kinh doanh' };
const LINE_21 = { id: 'rl-21', code: '21', name: 'Tiền chi để mua sắm, xây dựng TSCĐ' };
const N1 = makeCashFlowMapping();
const EXCLUDED = makeCashFlowMapping({
  id: 'cfm-in-111',
  direction: 'IN',
  contraAccount: { id: 'acc-111', code: '111', name: 'Tiền mặt' },
  sampleEntry: null,
  indicator: null,
  isSeeded: true,
  updatedByName: null,
});
const SEEDED = makeCashFlowMapping({
  id: 'cfm-out-331',
  sampleEntry: null,
  indicator: LINE_02,
  isSeeded: true,
  updatedByName: null,
});
const ACCOUNTS = [
  makeAccount({ id: 'acc-331', code: '331', name: 'Phải trả cho người bán', parentId: null }),
  makeAccount({ id: 'acc-642', code: '642', name: 'Chi phí quản lý', parentId: null }),
  makeAccount({ id: 'acc-own', code: '64171', name: 'Riêng', isOwn: true }),
  makeAccount({ id: 'acc-419', code: '419', name: 'CPQ', status: 'INACTIVE' }),
];

interface IDb {
  rows: ICashFlowMapping[];
  searches: string[];
  lookups: string[];
  sent: { url: string; body: unknown }[];
}

/** The backend of the screen: reads `db.rows`; the test answers the writes it checks. */
const renderMappings = (
  options: {
    rows?: ICashFlowMapping[];
    actions?: EPermissionAction[];
    query?: string;
    found?: ICashFlowLookup;
  } = {},
) => {
  const db: IDb = {
    rows: options.rows ?? [EXCLUDED, SEEDED, N1],
    searches: [],
    lookups: [],
    sent: [],
  };
  server.use(
    http.get('*/api/backend/cash-flow-mappings', ({ request }) => {
      db.searches.push(new URL(request.url).search);
      return HttpResponse.json(db.rows);
    }),
    http.get('*/api/backend/cash-flow-mappings/choices', () =>
      HttpResponse.json({ indicators: [LINE_02, LINE_07, LINE_21], sampleEntries: [ENTRY] }),
    ),
    http.get('*/api/backend/cash-flow-mappings/lookup', ({ request }) => {
      db.lookups.push(new URL(request.url).search);
      return HttpResponse.json(
        options.found ?? {
          classification: ECashFlowClassification.Classified,
          indicator: LINE_02,
          mapping: SEEDED,
        },
      );
    }),
    http.get('*/api/backend/accounts', () => HttpResponse.json(ACCOUNTS)),
  );
  renderFin02App({
    routes,
    route: `${ROUTE}${options.query ?? ''}`,
    actions: options.actions ?? [View, Create, Update, Delete],
  });
  return db;
};

/** Answers a write with `answer`, leaves `rows` on the backend, keeps what was sent. */
const answerWrite = (
  db: IDb,
  method: 'post' | 'patch' | 'delete',
  rows: ICashFlowMapping[],
  answer?: ICashFlowMapping,
) =>
  server.use(
    http[method]('*/api/backend/cash-flow-mappings*', async ({ request }) => {
      const text = await request.text();
      db.sent.push({ url: request.url, body: text === '' ? null : JSON.parse(text) });
      Object.assign(db, { rows });
      return answer
        ? HttpResponse.json(answer, { status: method === 'post' ? 201 : 200 })
        : new HttpResponse(null, { status: 204 });
    }),
  );

const refuseWrite = (method: 'post' | 'patch', code: EApiErrorCode, mentions: string[]) =>
  server.use(
    http[method]('*/api/backend/cash-flow-mappings*', () =>
      HttpResponse.json({ code, message: 'refused', mentions }, { status: 409 }),
    ),
  );

const rowOf = async (name: RegExp) => screen.findByRole('row', { name });
const N1_ROW = /^Tiền ra 331 NV060 /;
const SEEDED_ROW = /^Tiền ra 331 02 /;
const press = async (name: string, inside: HTMLElement = document.body) =>
  userEvent.click(within(inside).getByRole('button', { name }));
const choose = async (inside: HTMLElement, field: string, option: string | RegExp) => {
  await userEvent.click(within(inside).getByRole('combobox', { name: field }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
};
const openAdd = async () => {
  await userEvent.click(await screen.findByRole('button', { name: 'Thêm dòng' }));
  return screen.findByRole('dialog', { name: 'Thêm dòng nối' });
};
const openLookup = async () => {
  await userEvent.click(await screen.findByRole('button', { name: 'Thử tra' }));
  return screen.findByRole('region', { name: 'Thử tra' });
};

const CONNECTION_LOST = 'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại';

describe('Danh mục › Nối lưu chuyển tiền (FIN-02 UC 4.19)', () => {
  beforeEach(() => {
    stubModalDialogs();
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('H21 lists the rows in the order of the backend, no "Xóa" on a preloaded one', async () => {
    renderMappings();

    const row = await rowOf(N1_ROW);
    expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
      'Chiều',
      'Tài khoản đối ứng',
      'Nghiệp vụ mẫu',
      'Chỉ tiêu',
      'Nguồn',
      'Người sửa gần nhất',
      'Thao tác',
    ]);
    expect(row).toHaveTextContent('21 Tiền chi để mua sắm, xây dựng TSCĐ');
    expect(row).toHaveTextContent('Trần Thị B · 14/02/2027 10:05');
    expect(within(row).getByRole('button', { name: 'Xóa' })).toBeInTheDocument();
    const [, first, second] = screen.getAllByRole('row');
    expect(first).toHaveTextContent(/^Tiền vào111Không tínhNạp sẵn/);
    expect(within(second ?? row).getByRole('button', { name: 'Sửa' })).toBeInTheDocument();
    expect(within(second ?? row).queryByRole('button', { name: 'Xóa' })).not.toBeInTheDocument();
  });

  it('H22 asks the backend for the direction, the line and the account typed', async () => {
    const db = renderMappings();
    await rowOf(N1_ROW);

    await choose(document.body, 'Chiều', 'Tiền ra');
    await choose(document.body, 'Chỉ tiêu', 'Không tính');
    await userEvent.type(
      screen.getByRole('searchbox', { name: 'Tìm theo số hiệu tài khoản đối ứng' }),
      '642',
    );

    await waitFor(() =>
      expect(db.searches.at(-1)).toBe('?direction=OUT&indicator=EXCLUDED&search=642'),
    );
  });

  it('H22 says no row matches', async () => {
    renderMappings({ rows: [], query: '?q=999' });

    expect(await screen.findByText('Không có dòng nối phù hợp')).toBeInTheDocument();
  });

  it('E23 shows 50 rows a page and sorts by the header pressed', async () => {
    const rows = Array.from({ length: 84 }, (_, index) =>
      makeCashFlowMapping({
        id: `cfm-${index}`,
        contraAccount: { id: `acc-${index}`, code: String(100 + index), name: 'Tài khoản' },
      }),
    );
    renderMappings({ rows });

    await rowOf(/^Tiền ra 100 /);
    expect(screen.getAllByRole('row')).toHaveLength(51);
    await press('Trang sau');
    expect(screen.getAllByRole('row')).toHaveLength(35);
    await press('Tài khoản đối ứng');
    await press('Tài khoản đối ứng');
    const [, first] = screen.getAllByRole('row');
    expect(first).toHaveTextContent(/^Tiền ra183/);
  });

  it('H24 lets a user holding only View look a cash line up', async () => {
    const db = renderMappings({ actions: [View] });
    const panel = await openLookup();

    await choose(panel, 'Chiều', 'Tiền ra');
    await choose(panel, 'Tài khoản đối ứng', /^331/);
    await press('Xem chỉ tiêu', panel);

    expect(
      await within(panel).findByText('02 Tiền chi trả cho người cung cấp'),
    ).toBeInTheDocument();
    expect(within(panel).getByText('Tiền ra, 331')).toBeInTheDocument();
    expect(within(panel).getByText('Nạp sẵn')).toBeInTheDocument();
    expect(db.lookups).toEqual(['?direction=OUT&accountId=acc-331']);
    ['Thêm dòng', 'Sửa', 'Xóa'].forEach((name) =>
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument(),
    );
  });

  it('looks up again on "Tải lại" when the connection was lost (MSG-CHUNG-35)', async () => {
    const db = renderMappings();
    server.use(
      http.get('*/api/backend/cash-flow-mappings/lookup', () => HttpResponse.error(), {
        once: true,
      }),
    );
    const panel = await openLookup();
    await choose(panel, 'Chiều', 'Tiền ra');
    await choose(panel, 'Tài khoản đối ứng', /^331/);
    await press('Xem chỉ tiêu', panel);

    expect(await within(panel).findByText(CONNECTION_LOST)).toBeInTheDocument();
    await press('Tải lại', panel);

    expect(
      await within(panel).findByText('02 Tiền chi trả cho người cung cấp'),
    ).toBeInTheDocument();
    expect(within(panel).queryByText(CONNECTION_LOST)).not.toBeInTheDocument();
    expect(db.lookups).toEqual(['?direction=OUT&accountId=acc-331']);
  });

  it('opens the form on "Tải lại" once its choices are read (MSG-CHUNG-35)', async () => {
    renderMappings();
    // The filters of the screen read the choices too.
    let isLost = true;
    server.use(
      http.get('*/api/backend/cash-flow-mappings/choices', () =>
        isLost ? HttpResponse.error() : undefined,
      ),
    );
    const failed = await openAdd();
    expect(await within(failed).findByText(CONNECTION_LOST)).toBeInTheDocument();
    expect(within(failed).queryByRole('button', { name: 'Lưu' })).not.toBeInTheDocument();
    isLost = false;
    await press('Tải lại', failed);

    await screen.findByRole('button', { name: 'Lưu' });
    await choose(screen.getByRole('dialog', { name: 'Thêm dòng nối' }), 'Chỉ tiêu', /^21 /);
    expect(screen.queryByText(CONNECTION_LOST)).not.toBeInTheDocument();
  });

  it('E24 says a cash line no row fits is "Chưa phân loại"', async () => {
    renderMappings({
      found: {
        classification: ECashFlowClassification.Unclassified,
        indicator: null,
        mapping: null,
      },
    });
    const panel = await openLookup();
    await choose(panel, 'Chiều', 'Tiền ra');
    await choose(panel, 'Tài khoản đối ứng', /^642/);

    await press('Xem chỉ tiêu', panel);

    expect(await within(panel).findByText('Chưa phân loại')).toBeInTheDocument();
    expect(within(panel).queryByText('Dòng nối đã khớp')).not.toBeInTheDocument();
    await choose(panel, 'Chiều', 'Tiền vào');
    expect(within(panel).queryByText('Chưa phân loại')).not.toBeInTheDocument();
  });

  it('R32, R33 asks for the direction and the account at once, then for the one still empty', async () => {
    const db = renderMappings();
    const panel = await openLookup();

    await press('Xem chỉ tiêu', panel);
    expect(
      await within(panel).findByText('Chưa chọn chiều. Hãy chọn Tiền vào hoặc Tiền ra'),
    ).toBeInTheDocument();
    expect(
      within(panel).getByText('Chưa chọn tài khoản đối ứng. Hãy chọn tài khoản'),
    ).toBeInTheDocument();
    expect(within(panel).getByRole('combobox', { name: /Tài khoản đối ứng/ })).toBeInvalid();
    await choose(panel, 'Chiều', 'Tiền ra');
    await press('Xem chỉ tiêu', panel);

    expect(
      await within(panel).findByText('Chưa chọn tài khoản đối ứng. Hãy chọn tài khoản'),
    ).toBeInTheDocument();
    expect(within(panel).queryByText(/Chưa chọn chiều/)).not.toBeInTheDocument();
    expect(db.lookups).toEqual([]);
  });

  it('H27 adds a row, selects it and opens the filter that would hide it', async () => {
    const db = renderMappings({ rows: [EXCLUDED], query: '?direction=IN' });
    answerWrite(db, 'post', [EXCLUDED, N1], N1);
    const dialog = await openAdd();

    await choose(dialog, 'Chiều', 'Tiền ra');
    await choose(dialog, 'Tài khoản đối ứng', /^331/);
    await choose(dialog, 'Nghiệp vụ mẫu', /^NV060 /);
    await choose(dialog, 'Chỉ tiêu', /^21 /);
    await press('Lưu', dialog);

    expect(
      await screen.findByText('Đã thêm dòng nối Tiền ra, 331, NV060 vào chỉ tiêu 21'),
    ).toBeInTheDocument();
    expect(db.sent[0]?.body).toEqual({
      direction: 'OUT',
      contraAccountId: 'acc-331',
      sampleEntryId: 'se-nv060',
      indicatorId: 'rl-21',
      isExcluded: false,
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(async () => expect(await rowOf(N1_ROW)).toHaveAttribute('aria-selected', 'true'));
    expect(db.searches.at(-1)).toBe('');
  });

  it('E29 adds a row to "Không tính", without a sample transaction', async () => {
    const saved = makeCashFlowMapping({ id: 'cfm-x', sampleEntry: null, indicator: null });
    const db = renderMappings();
    answerWrite(db, 'post', [saved], saved);
    const dialog = await openAdd();
    await choose(dialog, 'Chiều', 'Tiền ra');
    await choose(dialog, 'Tài khoản đối ứng', /^331/);
    await choose(dialog, 'Chỉ tiêu', 'Không tính');

    await press('Lưu', dialog);

    expect(
      await screen.findByText('Đã thêm dòng nối Tiền ra, 331 vào Không tính'),
    ).toBeInTheDocument();
    expect(db.sent[0]?.body).toMatchObject({ indicatorId: null, isExcluded: true });
  });

  it('E30 offers shared accounts in use, and the lines of the backend with "Không tính"', async () => {
    renderMappings();
    const dialog = await openAdd();

    await userEvent.click(within(dialog).getByRole('combobox', { name: 'Tài khoản đối ứng' }));
    expect(await screen.findByRole('option', { name: /^331/ })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /^64171/ })).not.toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await userEvent.click(within(dialog).getByRole('combobox', { name: 'Chỉ tiêu' }));
    expect((await screen.findAllByRole('option')).map((option) => option.textContent)).toEqual([
      'Chọn chỉ tiêu',
      '02 Tiền chi trả cho người cung cấp',
      '07 Tiền chi khác cho hoạt động kinh doanh',
      '21 Tiền chi để mua sắm, xây dựng TSCĐ',
      'Không tính',
    ]);
  });

  it('H29 changes the line of a preloaded row, its other fields read only', async () => {
    const saved = { ...SEEDED, indicator: LINE_07, updatedByName: 'KTT' };
    const db = renderMappings();
    answerWrite(db, 'patch', [EXCLUDED, saved, N1], saved);
    await press('Sửa', await rowOf(SEEDED_ROW));
    const dialog = await screen.findByRole('dialog', { name: 'Sửa dòng nối' });

    expect(within(dialog).getByLabelText('Chiều')).toHaveValue('Tiền ra');
    expect(within(dialog).getByLabelText('Chiều')).toHaveAttribute('readonly');
    expect(within(dialog).getByLabelText('Tài khoản đối ứng')).toHaveAttribute('readonly');
    expect(within(dialog).getByLabelText('Nghiệp vụ mẫu')).toHaveAttribute('readonly');
    await choose(dialog, 'Chỉ tiêu', /^07 /);
    await press('Lưu', dialog);

    expect(
      await screen.findByText('Đã đổi dòng Tiền ra, 331 sang chỉ tiêu 07'),
    ).toBeInTheDocument();
    expect(db.sent[0]?.body).toMatchObject({
      direction: 'OUT',
      contraAccountId: 'acc-331',
      sampleEntryId: null,
      indicatorId: 'rl-07',
      expectedUpdatedAt: SEEDED.updatedAt,
    });
  });

  it.each([
    [
      'Nghiệp vụ mẫu',
      EApiErrorCode.CashFlowMappingEntryMismatch,
      ['NV051', '515'],
      'Nghiệp vụ mẫu NV051 không có dòng tiền đối ứng tài khoản 515. Hãy chọn nghiệp vụ khác hoặc để trống',
    ],
    [
      'Tài khoản đối ứng',
      EApiErrorCode.CashFlowMappingAccountPrivate,
      ['331', 'Hoàn Long'],
      'Tài khoản 331 là tài khoản riêng của Hoàn Long. Hãy chọn tài khoản dùng chung',
    ],
    [
      'Chiều',
      EApiErrorCode.CashFlowMappingFieldRequired,
      ['direction'],
      'Chưa chọn chiều. Hãy chọn Tiền vào hoặc Tiền ra',
    ],
  ])('R58 says a refusal about "%s" of a preloaded row', async (field, code, mentions, text) => {
    renderMappings();
    refuseWrite('patch', code, mentions);
    await press('Sửa', await rowOf(SEEDED_ROW));
    const dialog = await screen.findByRole('dialog', { name: 'Sửa dòng nối' });

    await press('Lưu', dialog);

    expect(await within(dialog).findByText(text)).toBeInTheDocument();
    expect(within(dialog).getByLabelText(field)).toHaveAttribute('aria-invalid', 'true');
  });

  it('H30, E54 keeps a stopped account and sample transaction the row holds', async () => {
    const stopped = makeCashFlowMapping({
      contraAccount: { id: 'acc-419', code: '419', name: 'Cổ phiếu quỹ' },
      sampleEntry: { id: 'se-nv062', code: 'NV062', name: 'Đã ngừng' },
    });
    renderMappings({ rows: [stopped] });

    await press('Sửa', await rowOf(/^Tiền ra 419 NV062 /));
    const dialog = await screen.findByRole('dialog', { name: 'Sửa dòng nối' });

    await waitFor(() =>
      expect(within(dialog).getByLabelText('Tài khoản đối ứng')).toHaveValue('419 CPQ'),
    );
    expect(within(dialog).getByRole('combobox', { name: 'Nghiệp vụ mẫu' })).toHaveTextContent(
      'NV062 Đã ngừng',
    );
  });

  it('E39 keeps the form when someone else saved the row first (MSG-CHUNG-02)', async () => {
    renderMappings();
    refuseWrite('patch', EApiErrorCode.CashFlowMappingChanged, [
      'OUT',
      '331',
      '',
      'Trần Thị B',
      'ACCOUNTANT',
      '2027-01-12T03:05:00.000Z',
    ]);
    await press('Sửa', await rowOf(SEEDED_ROW));
    const dialog = await screen.findByRole('dialog', { name: 'Sửa dòng nối' });

    await press('Lưu', dialog);

    expect(
      await within(dialog).findByText(
        'Dòng nối Tiền ra, 331 đã được Trần Thị B, Kế toán, đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
      ),
    ).toBeInTheDocument();
  });

  it('R45 marks every empty field and says the sentence of the first (5e)', async () => {
    renderMappings();
    refuseWrite('post', EApiErrorCode.CashFlowMappingFieldRequired, ['direction', 'indicatorId']);
    const dialog = await openAdd();

    await press('Lưu', dialog);

    expect(
      await within(dialog).findByText('Chưa chọn chiều. Hãy chọn Tiền vào hoặc Tiền ra'),
    ).toBeInTheDocument();
    expect(within(dialog).queryByText(/Chưa chọn Chỉ tiêu/)).not.toBeInTheDocument();
    const isMarked = (name: string) =>
      within(dialog).getByRole('combobox', { name }).getAttribute('aria-invalid');
    expect(['Chiều', 'Tài khoản đối ứng', 'Chỉ tiêu'].map(isMarked)).toEqual([
      'true',
      'false',
      'true',
    ]);
  });

  it('R35 shows a refusal of no field above the buttons (5a)', async () => {
    renderMappings();
    refuseWrite('post', EApiErrorCode.CashFlowMappingTaken, ['OUT', '331', '']);
    const dialog = await openAdd();

    await press('Lưu', dialog);

    expect(
      await within(dialog).findByText(
        'Đã có dòng Tiền ra, tài khoản 331, không có nghiệp vụ mẫu. Hãy sửa dòng đã có',
      ),
    ).toBeInTheDocument();
  });

  describe('a refused field is right again once it changes (FIN-01 mục 6 dòng 8)', () => {
    const isMarked = (dialog: HTMLElement, name: string) =>
      within(dialog).getByRole('combobox', { name }).getAttribute('aria-invalid') === 'true';

    it('R61 drops the mark and the sentence of a stopped sample transaction (5e)', async () => {
      renderMappings();
      refuseWrite('post', EApiErrorCode.CashFlowMappingEntryInactive, ['NV060']);
      const dialog = await openAdd();
      await choose(dialog, 'Nghiệp vụ mẫu', /^NV060 /);
      await press('Lưu', dialog);
      const refusal = await within(dialog).findByText(/NV060 .*ngừng dùng/i);
      expect(isMarked(dialog, 'Nghiệp vụ mẫu')).toBe(true);

      await choose(dialog, 'Nghiệp vụ mẫu', /^Không/);

      expect(isMarked(dialog, 'Nghiệp vụ mẫu')).toBe(false);
      expect(refusal).not.toBeInTheDocument();
      expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
    });

    it('R61 moves the sentence to the next field still empty (5e)', async () => {
      renderMappings();
      refuseWrite('post', EApiErrorCode.CashFlowMappingFieldRequired, ['direction', 'indicatorId']);
      const dialog = await openAdd();
      await press('Lưu', dialog);
      await within(dialog).findByText('Chưa chọn chiều. Hãy chọn Tiền vào hoặc Tiền ra');

      await choose(dialog, 'Chiều', 'Tiền ra');

      expect(isMarked(dialog, 'Chiều')).toBe(false);
      expect(isMarked(dialog, 'Chỉ tiêu')).toBe(true);
      expect(within(dialog).getByText('Chưa chọn Chỉ tiêu. Hãy chọn Chỉ tiêu')).toBeInTheDocument();
      expect(within(dialog).queryByText(/^Chưa chọn chiều/)).not.toBeInTheDocument();
    });

    it('E59 keeps a refusal of no field above the buttons (5a)', async () => {
      renderMappings();
      refuseWrite('post', EApiErrorCode.CashFlowMappingTaken, ['OUT', '331', '']);
      const dialog = await openAdd();
      await press('Lưu', dialog);
      const refusal = await within(dialog).findByText(/^Đã có dòng Tiền ra, tài khoản 331/);

      await choose(dialog, 'Chiều', 'Tiền ra');

      expect(refusal).toBeInTheDocument();
      expect(isMarked(dialog, 'Chiều')).toBe(false);
    });
  });

  it('H31 deletes an added row after the question and selects the row above', async () => {
    const db = renderMappings();
    answerWrite(db, 'delete', [EXCLUDED, SEEDED]);
    await press('Xóa', await rowOf(N1_ROW));

    const question = await screen.findByRole('dialog', {
      name: 'Xóa dòng nối Tiền ra, 331, NV060?',
    });
    expect(
      within(question).getByText('Dòng tiền ghi sổ sau đó sẽ dùng dòng chung hơn'),
    ).toBeInTheDocument();
    await press('Xóa dòng', question);

    expect(await screen.findByText('Đã xóa dòng nối Tiền ra, 331, NV060')).toBeInTheDocument();
    expect(new URL(db.sent[0]?.url ?? '').searchParams.get('expectedUpdatedAt')).toBe(N1.updatedAt);
    await waitFor(async () =>
      expect(await rowOf(SEEDED_ROW)).toHaveAttribute('aria-selected', 'true'),
    );
  });

  it('E19, E35 asks before leaving a form with a choice made', async () => {
    renderMappings();
    const dialog = await openAdd();
    await choose(dialog, 'Chiều', 'Tiền ra');

    await press('Hủy', dialog);

    expect(await screen.findByText('Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?')).toBeInTheDocument();
  });

  it('R25, R26 shows each button with its cell', async () => {
    renderMappings({ actions: [View, Update] });

    const row = await rowOf(N1_ROW);
    expect(within(row).getByRole('button', { name: 'Sửa' })).toBeInTheDocument();
    expect(within(row).queryByRole('button', { name: 'Xóa' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Thêm dòng' })).not.toBeInTheDocument();
  });
});
