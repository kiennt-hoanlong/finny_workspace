import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  ECashFlowAssignmentBasis,
  ECashFlowClassification,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  accountingOverviewFixture,
  bulkAssignCashFlowResultFixture,
  cashFlowIndicatorFixtures,
  cashFlowLineDetailFixture,
  cashFlowLinePageFixture,
  cashFlowRefusalFixtures,
  editedCashFlowLineDetailFixture,
  renderWithProviders,
  server,
  signInWith,
  stubModalDialogs,
  unclassifiedCashFlowLineDetailFixture,
  unclassifiedCashFlowLineFixture,
} from '@/test-utils';

import { CashFlowScreen } from './cash-flow-screen';

import type {
  IAccountingOverviewPeriod,
  ICashFlowLineDetail,
  ICashFlowLineListMeta,
} from '@finny/shared';

stubModalDialogs();

const cells = (...actions: EPermissionAction[]) =>
  actions.map((action) => composePermissionCode(EAuditModule.Fin13, action));

const VIEW = cells(EPermissionAction.View);
const POST = cells(EPermissionAction.View, EPermissionAction.Post);

const LINES_URL = '*/cash-flow-lines';
const LINE_URL = '*/cash-flow-lines/:id';
const SPLIT_URL = '*/cash-flow-lines/:id/split';
const BULK_URL = '*/cash-flow-lines/bulk-assign';

const TABLE = 'Dòng tiền';
const EDIT_TITLE = 'Sửa chỉ tiêu lưu chuyển tiền';

const renderScreen = (searchParams = '') =>
  renderWithProviders(
    <CashFlowScreen
      loading={<p>loading</p>}
      renderError={({ onRetry }) => (
        <button onClick={onRetry} type="button">
          retry
        </button>
      )}
    />,
    { locale: 'vi', searchParams, hasUrlMemory: true },
  );

/** The rows of the table, header left out, each as the text of its cells. */
const rowsOf = async (): Promise<string[]> => {
  const table = await screen.findByRole('table', { name: TABLE });
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent)
        .join(' | '),
    );
};

/** Opens the select `combobox` of `scope` and picks `option`. */
const choose = async (
  combobox: string,
  option: string,
  scope: Pick<typeof screen, 'getByRole'> = screen,
): Promise<void> => {
  await userEvent.click(scope.getByRole('combobox', { name: combobox }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
};

/** Opens the box on the line of `entry`: its form, once the line is read. */
const openEditOf = async (entry: string): Promise<HTMLElement> => {
  await userEvent.click(
    await screen.findByRole('button', { name: `Sửa chỉ tiêu dòng tiền của ${entry}` }),
  );
  await screen.findByRole('textbox', { name: 'Lý do' });
  return screen.getByRole('dialog', { name: EDIT_TITLE });
};

const answerDetailWith = (detail: ICashFlowLineDetail): void => {
  server.use(http.get(LINE_URL, () => HttpResponse.json(detail)));
};

/** What is asked of the list, each time as the address the server is sent. */
const listenToLists = (meta: Partial<ICashFlowLineListMeta> = {}): string[] => {
  const asked: string[] = [];
  server.use(
    http.get(LINES_URL, ({ request }) => {
      asked.push(new URL(request.url).search);
      return HttpResponse.json({
        ...cashFlowLinePageFixture,
        meta: { ...cashFlowLinePageFixture.meta, ...meta },
      });
    }),
  );
  return asked;
};

const [january, december] = accountingOverviewFixture.periods as [
  IAccountingOverviewPeriod,
  IAccountingOverviewPeriod,
];
const november: IAccountingOverviewPeriod = {
  ...december,
  id: 'ap-2026-11',
  startDate: '2026-11-01',
  endDate: '2026-11-30',
};

/** The company has 11/2026 as well, before the two periods of the fixture. */
const addNovember = (over: Partial<IAccountingOverviewPeriod> = {}): void => {
  server.use(
    http.get('*/accounting/overview', () =>
      HttpResponse.json({
        ...accountingOverviewFixture,
        periods: [january, december, { ...november, ...over }],
      }),
    ),
  );
};

/** "Kỳ" of the filters, the list of it open. */
const openPeriods = async (): Promise<HTMLElement> => {
  const field = await screen.findByRole('combobox', { name: 'Kỳ' });
  await userEvent.click(field);
  return field;
};

const LOCKED = 'Không sửa được chỉ tiêu';
const LEFT_IN_JANUARY =
  'Kỳ 01/2027 còn 1 dòng tiền Chưa phân loại, tổng 5.000.000 đ. Hãy sửa chỉ tiêu trước khi khóa kỳ';
const LEFT_IN_NOVEMBER =
  'Kỳ 11/2026 còn 2 dòng tiền Chưa phân loại, tổng 7.500.000 đ. Hãy sửa chỉ tiêu trước khi khóa kỳ';
/** 11/2026, open again, and 01/2027 both have lines left. */
const LEFT_IN_BOTH: Pick<ICashFlowLineListMeta, 'unclassifiedByPeriod'> = {
  unclassifiedByPeriod: [
    { period: { ...november, isLocked: false }, count: 2, amount: 7_500_000 },
    { period: january, count: 1, amount: 5_000_000 },
  ],
};

describe('CashFlowScreen', () => {
  it('lists the lines of the earliest open period, and what is left to classify (K1)', async () => {
    signInWith(POST);
    renderScreen();

    expect(screen.getByRole('heading', { level: 1, name: 'Dòng tiền' })).toBeInTheDocument();
    expect(await screen.findByText(LEFT_IN_JANUARY)).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Kỳ' })).toHaveTextContent('01/2027 (Đang mở)');
    expect(screen.getByRole('heading', { name: 'Dòng tiền kỳ 01/2027' })).toBeInTheDocument();
    expect(screen.getByText('4 dòng tiền của kỳ 01/2027')).toBeInTheDocument();
    expect(await rowsOf()).toEqual([
      ' | 18/01/2027 | BT-2027-00014 | Mua chứng khoán kinh doanh | 1121 VCB-HL | 121 |  | 5.000.000 | Chưa phân loại | Tự gắn | Sửa chỉ tiêu',
      ' | 20/01/2027 | BT-2027-00016 | Thanh toán công nợ nhà cung cấp | 1121 VCB-HL | 331 |  | 20.000.000 | 02 Tiền chi trả cho người cung cấp | Tự gắn | Sửa chỉ tiêu',
      ' | 20/01/2027 | BT-2027-00018 | Thu tiền thanh lý xe ô tô | 1121 VCB-HL | 711 | 50.000.000 |  | 22 Tiền thu từ thanh lý, nhượng bán TSCĐ | Kế toán sửa | Sửa chỉ tiêu',
      ' | 20/01/2027 | BT-2027-00019 | Thanh toán phí dịch vụ cho DT00001 | 1121 VCB-HL | 331Nội bộ |  | 15.000.000 | 02 Tiền chi trả cho người cung cấp | Tự gắn | Sửa chỉ tiêu',
    ]);
    expect(screen.getByRole('link', { name: 'BT-2027-00014' })).toHaveAttribute(
      'href',
      '/ledger/entries/je-2027-00014',
    );
  });

  it('shows a reader without "Ghi sổ" the lines only (3b, K5)', async () => {
    signInWith(VIEW);
    renderScreen();

    const table = await screen.findByRole('table', { name: TABLE });
    expect(within(table).queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Sửa chỉ tiêu/ })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Gán chỉ tiêu cho các dòng đã chọn' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Chưa phân loại, tổng/)).not.toBeInTheDocument();
  });

  it('lists several periods at once, named by the months they span (bước 2)', async () => {
    const asked = listenToLists();
    signInWith(POST);
    renderScreen('?page=2');
    const field = await openPeriods();

    await userEvent.click(screen.getByRole('option', { name: '12/2026 (Đã khóa)' }));

    expect(
      await screen.findByRole('heading', { name: 'Dòng tiền kỳ 12/2026 – 01/2027' }),
    ).toBeInTheDocument();
    expect(field).toHaveTextContent('12/2026 – 01/2027');
    expect(screen.getByText('4 dòng tiền của kỳ 12/2026 – 01/2027')).toBeInTheDocument();
    await waitFor(() =>
      expect(asked).toEqual([
        '?periodId=ap-2027-01&page=2',
        '?periodId=ap-2026-12&periodId=ap-2027-01&page=1',
      ]),
    );
    // One of the two is open: its lines can change, and what is left in it is said.
    expect(screen.queryByText(LOCKED)).not.toBeInTheDocument();
    expect(screen.getByText(LEFT_IN_JANUARY)).toBeInTheDocument();
  });

  it('is back to the earliest open period once none is chosen (bước 1)', async () => {
    const asked = listenToLists();
    signInWith(POST);
    renderScreen('?period=ap-2026-12');
    const field = await openPeriods();

    await userEvent.click(screen.getByRole('option', { name: '12/2026 (Đã khóa)' }));

    expect(
      await screen.findByRole('heading', { name: 'Dòng tiền kỳ 01/2027' }),
    ).toBeInTheDocument();
    expect(field).toHaveTextContent('01/2027 (Đang mở)');
    await waitFor(() => expect(asked.at(-1)).toBe('?periodId=ap-2027-01&page=1'));
  });

  it('says what each open period has left, in a line of its own (bước 1)', async () => {
    addNovember({ isLocked: false });
    listenToLists(LEFT_IN_BOTH);
    signInWith(POST);
    renderScreen('?period=ap-2026-11,ap-2027-01');

    expect(await screen.findByText(LEFT_IN_JANUARY)).toBeInTheDocument();
    expect(screen.getAllByRole('status').map(({ textContent }) => textContent)).toEqual([
      LEFT_IN_NOVEMBER,
      LEFT_IN_JANUARY,
    ]);
    // They are not next to each other: 12/2026 lies between them.
    expect(
      screen.getByRole('heading', { name: 'Dòng tiền kỳ 11/2026, 01/2027' }),
    ).toBeInTheDocument();
  });

  it('keeps, while the next lines are read, what the periods still chosen have left', async () => {
    addNovember({ isLocked: false });
    const next = Promise.withResolvers<undefined>();
    server.use(
      http.get(LINES_URL, async ({ request }) => {
        if (!request.url.includes('ap-2026-11')) await next.promise;
        return HttpResponse.json({
          ...cashFlowLinePageFixture,
          meta: { ...cashFlowLinePageFixture.meta, ...LEFT_IN_BOTH },
        });
      }),
    );
    signInWith(POST);
    renderScreen('?period=ap-2026-11,ap-2027-01');
    expect(await screen.findByText(LEFT_IN_NOVEMBER)).toBeInTheDocument();
    await openPeriods();

    await userEvent.click(screen.getByRole('option', { name: '11/2026 (Đang mở)' }));

    await waitFor(() => expect(screen.queryByText(LEFT_IN_NOVEMBER)).not.toBeInTheDocument());
    expect(screen.getByText(LEFT_IN_JANUARY)).toBeInTheDocument();
    next.resolve(undefined);
  });

  it('says so when every period chosen is locked (3a)', async () => {
    addNovember();
    signInWith(POST);
    renderScreen('?period=ap-2026-11,ap-2026-12');

    expect(await screen.findByText(LOCKED)).toBeInTheDocument();
    expect(
      screen.getByText(
        'Kỳ 11/2026 – 12/2026 đã khóa nên không sửa được chỉ tiêu. Hãy nhờ Kế toán trưởng mở lại kỳ rồi sửa',
      ),
    ).toBeInTheDocument();
  });

  it('says a locked period cannot change, and asks for its lines (3a, K4)', async () => {
    const asked: string[] = [];
    server.use(
      http.get(LINES_URL, ({ request }) => {
        asked.push(new URL(request.url).search);
        return HttpResponse.json({
          ...cashFlowLinePageFixture,
          items: cashFlowLinePageFixture.items.map((line) => ({ ...line, canEdit: false })),
        });
      }),
    );
    signInWith(POST);
    renderScreen('?period=ap-2026-12');

    expect(await screen.findByText(LOCKED)).toBeInTheDocument();
    expect(
      screen.getByText(
        'Kỳ 12/2026 đã khóa nên không sửa được chỉ tiêu. Hãy nhờ Kế toán trưởng mở lại kỳ rồi sửa',
      ),
    ).toBeInTheDocument();
    await screen.findByRole('table', { name: TABLE });
    expect(screen.queryByRole('button', { name: /^Sửa chỉ tiêu/ })).not.toBeInTheDocument();
    expect(asked).toContain('?periodId=ap-2026-12&page=1');
  });

  it('filters the lines and says when none matches', async () => {
    const asked: string[] = [];
    server.use(
      http.get(LINES_URL, ({ request }) => {
        const { search } = new URL(request.url);
        asked.push(search);
        const items = search.includes('indicator') ? [] : cashFlowLinePageFixture.items;
        return HttpResponse.json({ ...cashFlowLinePageFixture, items });
      }),
    );
    signInWith(POST);
    renderScreen();

    await screen.findByRole('table', { name: TABLE });
    await choose('Chỉ tiêu', 'Chưa phân loại');

    expect(await screen.findByText('Không tìm thấy kết quả phù hợp')).toBeInTheDocument();
    expect(asked).toContain('?periodId=ap-2027-01&page=1&indicator=UNCLASSIFIED');
  });

  it('says a period without a line of cash has none (bước 2)', async () => {
    server.use(
      http.get(LINES_URL, () => HttpResponse.json({ ...cashFlowLinePageFixture, items: [] })),
    );
    signInWith(POST);
    renderScreen();

    expect(await screen.findByText('Không có dòng tiền nào ở kỳ đã chọn')).toBeInTheDocument();
  });

  it('sets one line to 07 (bước 2 to 4)', async () => {
    const sent: unknown[] = [];
    answerDetailWith(unclassifiedCashFlowLineDetailFixture);
    server.use(
      http.patch(LINE_URL, async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json({ ...unclassifiedCashFlowLineFixture, version: 2 });
      }),
    );
    signInWith(POST);
    renderScreen();

    const dialog = await openEditOf('BT-2027-00014');
    expect(within(dialog).getByRole('status', { name: 'Dòng tiền' })).toHaveTextContent(
      'BT-2027-00014 · Tiền ra 5.000.000 đ · Có 1121, đối ứng 121',
    );
    expect(within(dialog).getByRole('status', { name: 'Chỉ tiêu đang gắn' })).toHaveTextContent(
      'Chưa phân loại · không dòng nào khớp',
    );

    await choose('Chỉ tiêu mới', '07 Tiền chi khác cho hoạt động kinh doanh');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    expect(await screen.findByText('Đã sửa chỉ tiêu lưu chuyển tiền')).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: EDIT_TITLE })).not.toBeInTheDocument();
    expect(sent).toEqual([
      {
        classification: ECashFlowClassification.Classified,
        indicatorId: cashFlowIndicatorFixtures.otherPaid.id,
        version: 1,
        reason: null,
      },
    ]);
  });

  it('says that the rule on foreign currency chose line 61 (QT-78 c)', async () => {
    const indicator = {
      id: 'b03-61',
      code: '61',
      name: 'Ảnh hưởng của thay đổi tỷ giá hối đoái quy đổi ngoại tệ',
    };
    const classification = ECashFlowClassification.Classified;
    const basis = ECashFlowAssignmentBasis.ForeignCurrency;
    answerDetailWith({
      ...cashFlowLineDetailFixture,
      indicator,
      assignment: { classification, indicator, basis, mappingLabels: [] },
    });
    signInWith(POST);
    renderScreen();

    const dialog = await openEditOf('BT-2027-00016');
    expect(
      await within(dialog).findByRole('status', { name: 'Chỉ tiêu đang gắn' }),
    ).toHaveTextContent(`61 ${indicator.name} · theo quy tắc ngoại tệ`);
  });

  it('says who changed a line and why (chốt 6b B2)', async () => {
    answerDetailWith(editedCashFlowLineDetailFixture);
    signInWith(POST);
    renderScreen();

    const dialog = await openEditOf('BT-2027-00018');
    expect(within(dialog).getByRole('status', { name: 'Chỉ tiêu đang gắn' })).toHaveTextContent(
      '22 Tiền thu từ thanh lý, nhượng bán TSCĐ · Lê Minh Châu sửa lúc 22/01/2027 14:30: Thu từ thanh lý tài sản cố định',
    );
  });

  it.each([
    ['named by the server', ['20'], 'Chỉ tiêu 20 là dòng tổng. Hãy chọn chỉ tiêu chi tiết'],
    [
      'of a backend before v0.4.0',
      [],
      'Có chỉ tiêu đã chọn là dòng tổng. Hãy chọn chỉ tiêu chi tiết',
    ],
  ])('tells a total line under the select: %s (4b, K6)', async (_case, mentions, sentence) => {
    const { body, status } = cashFlowRefusalFixtures.indicatorIsTotal;
    server.use(http.patch(LINE_URL, () => HttpResponse.json({ ...body, mentions }, { status })));
    signInWith(POST);
    renderScreen();

    const dialog = await openEditOf('BT-2027-00016');
    await choose('Chỉ tiêu mới', '07 Tiền chi khác cho hoạt động kinh doanh');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    expect(await within(dialog).findByText(sentence)).toBeInTheDocument();
    expect(within(dialog).getByRole('combobox', { name: 'Chỉ tiêu mới' })).toBeInvalid();
  });

  it.each([
    [
      'the indicator changed by someone else',
      cashFlowRefusalFixtures.lineStale,
      'Chỉ tiêu của dòng tiền BT-2027-00016 đã được Lê Minh Châu, Kế toán trưởng, đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    ],
    [
      'the indicator changed in another tab',
      cashFlowRefusalFixtures.lineChangedByYou,
      'Bạn vừa đổi chỉ tiêu của dòng tiền BT-2027-00016 ở thẻ trình duyệt khác lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    ],
    [
      'the entry amended by someone else',
      cashFlowRefusalFixtures.entryChanged,
      'Bút toán BT-2027-00016 đã được Lê Minh Châu, Kế toán trưởng, đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    ],
    [
      'the entry amended in another tab',
      cashFlowRefusalFixtures.entryChangedByYou,
      'Bạn vừa đổi bút toán BT-2027-00016 ở thẻ trình duyệt khác lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    ],
  ])('tells who and when: %s (4c)', async (_case, { body, status }, sentence) => {
    server.use(http.patch(LINE_URL, () => HttpResponse.json(body, { status })));
    signInWith(POST);
    renderScreen();

    const dialog = await openEditOf('BT-2027-00016');
    await choose('Chỉ tiêu mới', '07 Tiền chi khác cho hoạt động kinh doanh');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    expect(await within(dialog).findByText(sentence)).toBeInTheDocument();
  });

  it('opens "Không có quyền" when the save is refused for want of "Ghi sổ" (K7)', async () => {
    server.use(
      http.patch(LINE_URL, () =>
        HttpResponse.json({ code: EApiErrorCode.Forbidden }, { status: 403 }),
      ),
    );
    signInWith(POST);
    renderScreen();

    const dialog = await openEditOf('BT-2027-00016');
    await choose('Chỉ tiêu mới', '07 Tiền chi khác cho hoạt động kinh doanh');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    const refusal = await screen.findByRole('dialog', { name: 'Không có quyền' });
    expect(
      within(refusal).getByText('Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: EDIT_TITLE })).not.toBeInTheDocument();
  });

  it('splits a line once the parts add up (4a, K2)', async () => {
    const sent: unknown[] = [];
    server.use(
      http.post(SPLIT_URL, async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json([]);
      }),
    );
    signInWith(POST);
    renderScreen();

    const dialog = await openEditOf('BT-2027-00016');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Chia thành nhiều chỉ tiêu' }),
    );
    const firstAmount = within(dialog).getByRole('textbox', { name: 'Số tiền của phần 1' });
    await userEvent.clear(firstAmount);
    await userEvent.type(firstAmount, '12000000');
    await choose('Chỉ tiêu của phần 2', '34 Tiền trả nợ gốc vay');
    const secondAmount = within(dialog).getByRole('textbox', { name: 'Số tiền của phần 2' });
    await userEvent.type(secondAmount, '6000000');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    expect(
      await within(dialog).findByText(
        'Tổng các phần là 18.000.000 đ, khác số tiền dòng tiền 20.000.000 đ. Hãy sửa số tiền các phần',
      ),
    ).toBeInTheDocument();
    expect(sent).toEqual([]);

    await userEvent.clear(secondAmount);
    await userEvent.type(secondAmount, '8000000');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    expect(await screen.findByText('Đã sửa chỉ tiêu lưu chuyển tiền')).toBeInTheDocument();
    expect(sent).toEqual([
      {
        current: [{ id: 'cfl-2027-00016', version: 1 }],
        parts: [
          {
            classification: ECashFlowClassification.Classified,
            indicatorId: cashFlowIndicatorFixtures.supplierPaid.id,
            amount: 12_000_000,
          },
          {
            classification: ECashFlowClassification.Classified,
            indicatorId: cashFlowIndicatorFixtures.loanRepaid.id,
            amount: 8_000_000,
          },
        ],
        reason: null,
      },
    ]);
  });

  it('assigns the rows ticked and tells the ones left (bước 5, 5a, K3)', async () => {
    const sent: unknown[] = [];
    server.use(
      http.post(BULK_URL, async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json(bulkAssignCashFlowResultFixture);
      }),
    );
    signInWith(POST);
    renderScreen();

    const bulk = await screen.findByRole('button', { name: 'Gán chỉ tiêu cho các dòng đã chọn' });
    expect(bulk).toBeDisabled();
    await userEvent.click(
      await screen.findByRole('checkbox', { name: 'Chọn dòng tiền của BT-2027-00014' }),
    );
    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Chọn dòng tiền của BT-2027-00016' }),
    );
    expect(screen.getByText('Đã chọn 2 dòng')).toBeInTheDocument();
    await userEvent.click(bulk);

    const dialog = await screen.findByRole('dialog', { name: 'Gán chỉ tiêu cho các dòng đã chọn' });
    await choose('Chỉ tiêu', 'Không tính', within(dialog));
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Lý do' }), 'Chuyển quỹ');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    expect(
      await screen.findByText('Đã gán chỉ tiêu cho 4 dòng. Bỏ qua 1 dòng của kỳ đã khóa'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('BT-2026-00110 thuộc kỳ 12/2026 đã khóa, giữ chỉ tiêu cũ'),
    ).toBeInTheDocument();
    expect(sent).toEqual([
      {
        classification: ECashFlowClassification.Excluded,
        indicatorId: null,
        items: [
          { id: 'cfl-2027-00014', version: 1 },
          { id: 'cfl-2027-00016', version: 1 },
        ],
        reason: 'Chuyển quỹ',
      },
    ]);
    expect(await screen.findByText('4 dòng tiền của kỳ 01/2027')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('names the locked periods some of the rows ticked are in (bước 5)', async () => {
    const [first, second, ...others] = cashFlowLinePageFixture.items;
    server.use(
      http.get(LINES_URL, () =>
        HttpResponse.json({
          ...cashFlowLinePageFixture,
          items: [
            { ...first, period: december, canEdit: false },
            { ...second, period: december, canEdit: false },
            ...others,
          ],
        }),
      ),
    );
    signInWith(POST);
    renderScreen('?period=ap-2026-12,ap-2027-01');
    const tick = async (entry: string): Promise<void> =>
      userEvent.click(await screen.findByRole('checkbox', { name: `Chọn dòng tiền của ${entry}` }));

    await tick('BT-2027-00018');
    expect(screen.getByText('Đã chọn 1 dòng')).toBeInTheDocument();
    await tick('BT-2027-00014');
    await tick('BT-2027-00016');

    expect(screen.getByText('Đã chọn 3 dòng · kỳ 12/2026 đã khóa')).toBeInTheDocument();
  });
});
