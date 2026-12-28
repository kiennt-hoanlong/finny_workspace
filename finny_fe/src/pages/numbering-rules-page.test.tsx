import {
  EApiErrorCode,
  ENumberingChoiceStatus,
  ENumberResetCycle,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';

import { sessionOptions } from '@/features/auth';
import {
  dayInvalidText,
  expectDayRefused,
  hoanLongFixture,
  makeFiscalYear,
  mindraFixture,
  renderFin02App,
  retypeDay,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { routes } from '../router';

import type {
  IFiscalYearView,
  INumberingRow,
  INumberingRuleInput,
  INumberingRuleView,
  INumberingScreen,
} from '@finny/shared';

const { View, Create, Update, Delete } = EPermissionAction;
const ROUTE = '/catalogs/numbering-rules';

const makeRule = (overrides: Partial<INumberingRuleView> = {}): INumberingRuleView => ({
  id: null,
  prefix: 'PT',
  pattern: '{PREFIX}-{YYYY}-{SEQ}',
  seqLength: 5,
  resetCycle: ENumberResetCycle.Yearly,
  startNumber: 1,
  effectiveFrom: null,
  effectiveTo: null,
  choiceStatus: ENumberingChoiceStatus.Suggested,
  isLocked: false,
  sampleNumber: 'PT-2027-00001',
  ...overrides,
});

const PT: INumberingRow = {
  voucherType: { id: 't-pt', code: 'PT', name: 'Phiếu thu' },
  rules: [makeRule()],
  lastIssuedNumber: null,
  lastIssued: null,
};
const PC: INumberingRow = {
  voucherType: { id: 't-pc', code: 'PC', name: 'Phiếu chi' },
  rules: [
    makeRule({
      id: 'r-pc',
      prefix: 'PC',
      effectiveFrom: '2027-01-01',
      choiceStatus: ENumberingChoiceStatus.Custom,
      isLocked: true,
      sampleNumber: 'PC-2027-00001',
    }),
  ],
  lastIssuedNumber: 'PC-2027-00128',
  lastIssued: 128,
};
const GBN: INumberingRow = {
  voucherType: { id: 't-gbn', code: 'GBN', name: 'Giấy báo nợ' },
  rules: [
    makeRule({
      id: 'r-gbn',
      prefix: 'GBN',
      pattern: '{PREFIX}-{SEQ}',
      seqLength: 6,
      resetCycle: ENumberResetCycle.Never,
      effectiveFrom: '2027-01-01',
      choiceStatus: ENumberingChoiceStatus.Custom,
      sampleNumber: 'GBN-000001',
    }),
  ],
  lastIssuedNumber: null,
  lastIssued: null,
};
const JOURNAL: INumberingRow = {
  voucherType: null,
  rules: [makeRule({ prefix: 'BT', sampleNumber: 'BT-2027-00001' })],
  lastIssuedNumber: null,
  lastIssued: null,
};

interface IRenderOptions {
  screen?: Partial<INumberingScreen>;
  actions?: EPermissionAction[];
  company?: typeof mindraFixture;
  /** The fiscal years opened; `null` when they cannot be read. */
  years?: IFiscalYearView[] | null;
}

const refusal = (code: EApiErrorCode, mentions: string[] = [], status = 409) =>
  HttpResponse.json({ code, mentions }, { status });

/** The backend of the screen; the test answers the writes it checks. */
const renderNumbering = ({
  screen: data = {},
  actions = [View, Create, Update, Delete],
  company,
  years = [],
}: IRenderOptions = {}) => {
  const db = {
    screen: { rows: [GBN, PC, PT, JOURNAL], suggestedTypeCount: 0, ...data },
    searches: [] as string[],
    years,
  };
  server.use(
    http.get('*/api/backend/numbering-rules', ({ request }) => {
      db.searches.push(new URL(request.url).search);
      return HttpResponse.json(db.screen);
    }),
    http.get('*/api/backend/fiscal-years', () =>
      db.years === null ? HttpResponse.json({}, { status: 500 }) : HttpResponse.json(db.years),
    ),
    http.get('*/api/backend/voucher-types/:id', ({ params }) =>
      HttpResponse.json({
        id: params.id,
        defaultPrefix: params.id === 't-gbn' ? 'GBN' : 'PT',
        suggestedPattern: '{PREFIX}-{YYYY}-{SEQ}',
        suggestedSeqLength: 5,
        defaultResetCycle: ENumberResetCycle.Yearly,
      }),
    ),
  );
  const app = renderFin02App({ routes, route: ROUTE, actions, ...(company ? { company } : {}) });
  return Object.assign(db, { queryClient: app.queryClient });
};

const rowOf = async (name: string) => screen.findByRole('row', { name: new RegExp(`^${name} `) });

const press = async (name: string | RegExp, inside: HTMLElement = document.body) =>
  userEvent.click(within(inside).getByRole('button', { name }));

const openSetup = async (name: string): Promise<HTMLElement> => {
  await press('Thiết lập', await rowOf(name));
  return screen.findByRole('dialog', { name: `Thiết lập đánh số ${name}` });
};

/** Captures the body a write sends, and answers with `row`. */
const answerWrite = (method: 'put' | 'post', path: string, row: INumberingRow) => {
  const sent: INumberingRuleInput[] = [];
  server.use(
    http[method](`*/api/backend/numbering-rules/${path}`, async ({ request }) => {
      sent.push((await request.json()) as INumberingRuleInput);
      return HttpResponse.json(row);
    }),
  );
  return sent;
};

/**
 * Answers Đổi từ ngày with `row`: the check before the question (`?checkOnly=true`) and the save,
 * each body captured apart.
 */
const answerChange = (row: INumberingRow) => {
  const calls = { checked: [] as INumberingRuleInput[], sent: [] as INumberingRuleInput[] };
  server.use(
    http.post('*/api/backend/numbering-rules/change-from-date', async ({ request }) => {
      const isCheck = new URL(request.url).searchParams.get('checkOnly') === 'true';
      (isCheck ? calls.checked : calls.sent).push((await request.json()) as INumberingRuleInput);
      return HttpResponse.json(row);
    }),
  );
  return calls;
};

/** Refuses the check of Đổi từ ngày; a save would answer 500. */
const refuseChangeCheck = (code: EApiErrorCode, mentions: string[] = []) => {
  const sent: string[] = [];
  server.use(
    http.post('*/api/backend/numbering-rules/change-from-date', ({ request }) => {
      sent.push(new URL(request.url).search);
      return new URL(request.url).searchParams.get('checkOnly') === 'true'
        ? refusal(code, mentions, 400)
        : HttpResponse.json({}, { status: 500 });
    }),
  );
  return sent;
};

/** A company whose year 2028 runs from 01/04/2027 to 31/03/2028. */
const APRIL_YEAR = makeFiscalYear({
  id: 'y-2028',
  year: 2028,
  startDate: '2027-04-01',
  endDate: '2028-03-31',
});

/** The sentence of a text left in "Mẫu số" that no pattern can be read from. */
const notRead = (text: string): string =>
  `Không nhận ra mẫu số từ ${text}. Hãy chọn một cách gợi ý hoặc bấm nút chèn thành phần`;

const INACTIVE = { ...hoanLongFixture, isActive: false };

const sampleOf = (dialog: HTMLElement) => within(dialog).getByText(/^Số ví dụ: /);

describe('Danh mục › Đánh số chứng từ (FIN-02 UC 4.17)', () => {
  beforeAll(() => {
    Element.prototype.scrollIntoView = vi.fn();
  });

  beforeEach(() => {
    stubModalDialogs();
  });

  describe('the filter after a write (QT-93 a)', () => {
    const PT_CUSTOM: INumberingRow = {
      ...PT,
      rules: [
        makeRule({
          id: 'r-pt',
          effectiveFrom: '2027-01-01',
          choiceStatus: ENumberingChoiceStatus.Custom,
        }),
      ],
    };
    const PC_CHANGED: INumberingRow = {
      ...PC,
      rules: [
        makeRule({
          id: 'r-pc-2',
          prefix: 'PC',
          effectiveFrom: '2028-01-01',
          choiceStatus: ENumberingChoiceStatus.Custom,
        }),
        ...PC.rules,
      ],
    };
    const filterBox = () => screen.getByRole('combobox', { name: 'Trạng thái' });
    const chooseFilter = async (name: string) => {
      await userEvent.click(filterBox());
      await userEvent.click(await screen.findByRole('option', { name }));
      await waitFor(() => expect(filterBox()).toHaveTextContent(name));
    };
    /** The screen as the backend filters it, one row that a write replaces by `after`. */
    const renderMoving = (before: INumberingRow, after: INumberingRow) => {
      const db = renderNumbering();
      let row = before;
      server.use(
        http.get('*/api/backend/numbering-rules', ({ request }) => {
          const filter = new URL(request.url).searchParams.get('filter') ?? 'ALL';
          const isShown =
            filter === 'ALL' ||
            (filter === 'LOCKED'
              ? row.rules.some(({ isLocked }) => isLocked)
              : row.rules.at(-1)?.choiceStatus === filter);
          return HttpResponse.json({ ...db.screen, rows: isShown ? [row] : [] });
        }),
        ...(['put', 'post', 'delete'] as const).map((method) =>
          http[method]('*/api/backend/numbering-rules/*', ({ request }) => {
            const isCheck = new URL(request.url).searchParams.get('checkOnly') === 'true';
            if (!isCheck) row = after;
            return HttpResponse.json(after);
          }),
        ),
      );
    };
    const expectSelected = async (name: string) => {
      const [row] = await screen.findAllByRole('row', { name: new RegExp(`^${name} `) });
      expect(row).toHaveAttribute('aria-selected', 'true');
    };

    it.each([
      ['H40 goes to "Đã tự chọn" once a rule is set up', 'Đang dùng gợi ý', 'Đã tự chọn'],
      ['E32 stays on "Tất cả"', 'Tất cả', 'Tất cả'],
    ])('%s', async (_case, from, to) => {
      renderMoving(PT, PT_CUSTOM);
      await rowOf('Phiếu thu');
      await chooseFilter(from);

      const dialog = await openSetup('Phiếu thu');
      await within(dialog).findAllByRole('radio');
      await press('Lưu', dialog);

      expect(await screen.findByText(/^Đã thiết lập đánh số Phiếu thu/)).toBeInTheDocument();
      await waitFor(() => expect(filterBox()).toHaveTextContent(to));
      await expectSelected('Phiếu thu');
    });

    it('H41 goes back to "Đang dùng gợi ý" once the rule is deleted', async () => {
      renderMoving(PT_CUSTOM, PT);
      await rowOf('Phiếu thu');
      await chooseFilter('Đã tự chọn');

      await press('Thao tác khác của Phiếu thu', await rowOf('Phiếu thu'));
      await userEvent.click(await screen.findByRole('menuitem', { name: 'Xóa' }));
      await press('Xóa', await screen.findByRole('dialog'));

      expect(await screen.findByText(/^Đã xóa quy tắc đánh số Phiếu thu/)).toBeInTheDocument();
      await waitFor(() => expect(filterBox()).toHaveTextContent('Đang dùng gợi ý'));
      await expectSelected('Phiếu thu');
    });

    it('E33 stays on "Đã khóa" after Đổi từ ngày: the old rule is still locked', async () => {
      renderMoving(PC, PC_CHANGED);
      await rowOf('Phiếu chi');
      await chooseFilter('Đã khóa');

      await press('Đổi từ ngày', await rowOf('Phiếu chi'));
      const dialog = await screen.findByRole('dialog', { name: 'Đổi từ ngày: Phiếu chi' });
      await userEvent.type(within(dialog).getByLabelText('Ngày hiệu lực mới'), '01/01/2028');
      await within(dialog).findAllByRole('radio');
      await press('Lưu', dialog);
      await press('Đổi từ ngày', await screen.findByRole('dialog', { name: /^Đổi cách đánh số/ }));

      expect(await screen.findByText(/^Đã đổi cách đánh số Phiếu chi/)).toBeInTheDocument();
      expect(filterBox()).toHaveTextContent('Đã khóa');
      await expectSelected('Phiếu chi');
    });
  });

  describe('the list', () => {
    it('H20 shows the 9 columns of bước 1, the journal row last, the lock', async () => {
      renderNumbering();

      const pc = await rowOf('Phiếu chi');
      expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
        'Loại chứng từ',
        'Tiền tố',
        'Mẫu số',
        'Độ dài phần số',
        'Chu kỳ đánh lại số',
        'Số bắt đầu',
        'Hiệu lực từ',
        'Số ví dụ',
        'Trạng thái chọn',
        '',
      ]);
      expect(
        within(pc).getByText('Tiền tố, gạch ngang, năm 4 chữ số, gạch ngang, số thứ tự'),
      ).toBeInTheDocument();
      expect(within(pc).getByRole('img', { name: 'Đã dùng để cấp số' })).toBeInTheDocument();
      expect(within(pc).getByText('01/01/2027')).toBeInTheDocument();
      expect(within(await rowOf('Phiếu thu')).getByText('Đang dùng gợi ý')).toBeInTheDocument();
      const rows = screen.getAllByRole('row');
      expect(rows.at(-1)).toHaveTextContent(/^Số bút toán/);
    });

    it('E23 asks the backend again by the filter', async () => {
      const db = renderNumbering();
      await rowOf('Phiếu thu');

      await userEvent.click(screen.getByRole('combobox', { name: 'Trạng thái' }));
      await userEvent.click(await screen.findByRole('option', { name: 'Đã khóa' }));

      await waitFor(() => expect(db.searches.at(-1)).toBe('?filter=LOCKED'));
      expect(db.searches[0]).toBe('');
    });

    it('E23 says so when the filter leaves no row', async () => {
      renderNumbering({ screen: { rows: [] } });

      expect(
        await screen.findByText(
          'Không tìm thấy quy tắc đánh số phù hợp. Hãy đổi từ khóa hoặc bộ lọc',
        ),
      ).toBeInTheDocument();
    });

    it('H35 reminds a Sửa holder of the types on the suggestion (1a)', async () => {
      renderNumbering({ screen: { suggestedTypeCount: 4 }, company: mindraFixture });

      expect(
        await screen.findByText(
          'Còn 4 loại chứng từ đang dùng gợi ý mặc định. Hãy bấm Thiết lập trước chứng từ đầu tiên',
        ),
      ).toBeInTheDocument();
    });

    it('E52 says nothing once no type is on a suggestion that may still change', async () => {
      renderNumbering({ screen: { suggestedTypeCount: 0 } });

      await rowOf('Phiếu chi');
      expect(screen.queryByText(/đang dùng gợi ý mặc định/)).not.toBeInTheDocument();
    });

    it('E16 shows View only users no button, and their versions of 1a and 2a', async () => {
      renderNumbering({ screen: { suggestedTypeCount: 4 }, actions: [View] });

      const pc = await rowOf('Phiếu chi');
      expect(within(pc).queryByRole('button')).not.toBeInTheDocument();
      expect(within(await rowOf('Phiếu thu')).queryByRole('button')).not.toBeInTheDocument();
      expect(
        screen.getByText(
          'Còn 4 loại chứng từ đang dùng gợi ý mặc định. Hãy nhờ người có quyền Sửa thiết lập trước chứng từ đầu tiên',
        ),
      ).toBeInTheDocument();
      expect(screen.getByText('Hãy nhờ người có quyền Sửa đổi từ ngày')).toBeInTheDocument();
    });

    it.each([
      ['with Sửa', [View, Create, Update, Delete]],
      ['without Sửa', [View]],
    ])(
      'E37 at an inactive company tells no one %s to do anything (1a, 2a)',
      async (_who, actions) => {
        renderNumbering({ screen: { suggestedTypeCount: 4 }, actions, company: INACTIVE });

        await rowOf('Phiếu chi');
        expect(
          screen.getByText('Quy tắc đã dùng để cấp số nên không sửa được'),
        ).toBeInTheDocument();
        expect(screen.queryByText(/đang dùng gợi ý mặc định/)).not.toBeInTheDocument();
        expect(screen.queryByText(/Hãy (bấm|nhờ)/)).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /Thiết lập|Đổi từ ngày/ })).toBeNull();
        expect(
          screen.getByText(
            'Hoàn Long đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại',
          ),
        ).toBeInTheDocument();
      },
    );

    it('R35 gives a locked rule Đổi từ ngày, no Thiết lập, and the 2a text', async () => {
      renderNumbering();

      const pc = await rowOf('Phiếu chi');
      expect(within(pc).getByRole('button', { name: 'Đổi từ ngày' })).toBeInTheDocument();
      expect(within(pc).queryByRole('button', { name: 'Thiết lập' })).not.toBeInTheDocument();
      expect(screen.getByText('Quy tắc đã dùng để cấp số nên không sửa được')).toBeInTheDocument();
      expect(screen.getByText('Hãy bấm Đổi từ ngày để đặt cách đánh số mới')).toBeInTheDocument();
    });
  });

  describe('Thiết lập', () => {
    it('H21 offers the ways of Bảng 4.17b, saves way 3 and says the first number', async () => {
      renderNumbering();
      const saved: INumberingRow = {
        ...PT,
        rules: [
          makeRule({
            id: 'r-pt',
            pattern: '{PREFIX}-{SEQ}',
            seqLength: 6,
            sampleNumber: 'PT-000001',
          }),
        ],
      };
      const sent = answerWrite('put', 'setup', saved);
      const dialog = await openSetup('Phiếu thu');

      expect(within(dialog).getByLabelText('Pháp nhân')).toHaveValue('Hoàn Long');
      expect(within(dialog).getByLabelText('Loại chứng từ')).toHaveValue('Phiếu thu');
      const ways = await within(dialog).findAllByRole('radio');
      expect(ways.map((way) => way.closest('label')?.textContent)).toEqual([
        expect.stringContaining('Theo năm (gợi ý mặc định)PT-2027-00001'),
        expect.stringContaining('Theo năm và thángPT2701/0001'),
        expect.stringContaining('Liên tục, không đánh lạiPT-000001'),
      ]);
      expect(ways[0]).toBeChecked();
      expect(within(dialog).getByLabelText('Hiệu lực từ ngày')).toHaveAttribute('readonly');
      expect(within(dialog).getByLabelText('Hiệu lực từ ngày')).toHaveValue('01/01/2027');
      expect(within(dialog).getByText('Cố định là 01/01/2027')).toBeInTheDocument();

      await userEvent.click(within(dialog).getByRole('radio', { name: /Liên tục/ }));
      expect(sampleOf(dialog)).toHaveTextContent('Số ví dụ: PT-000001');
      await press('Lưu', dialog);

      expect(
        await screen.findByText(
          'Đã thiết lập đánh số Phiếu thu của Hoàn Long: số đầu tiên PT-000001',
        ),
      ).toBeInTheDocument();
      expect(sent).toEqual([
        {
          voucherTypeId: 't-pt',
          prefix: 'PT',
          pattern: '{PREFIX}-{SEQ}',
          seqLength: 6,
          resetCycle: ENumberResetCycle.Never,
          startNumber: 1,
          effectiveFrom: '2027-01-01',
        },
      ]);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('reads the ways again on "Tải lại" when the connection was lost (MSG-CHUNG-35)', async () => {
      renderNumbering();
      server.use(
        http.get('*/api/backend/voucher-types/:id', () => HttpResponse.error(), { once: true }),
      );
      const dialog = await openSetup('Phiếu thu');

      expect(
        await within(dialog).findByText(
          'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại',
        ),
      ).toBeInTheDocument();
      await press('Tải lại', dialog);

      expect(await within(dialog).findAllByRole('radio')).not.toHaveLength(0);
      expect(within(dialog).queryByRole('button', { name: 'Tải lại' })).not.toBeInTheDocument();
    });

    it('H22 fills the form from the latest number (3b)', async () => {
      renderNumbering();
      const dialog = await openSetup('Giấy báo nợ');

      await userEvent.type(
        within(dialog).getByLabelText('Số chứng từ gần nhất'),
        'GBN-000345{Enter}',
      );

      expect(within(dialog).getByLabelText('Tiền tố')).toHaveValue('GBN');
      expect(within(dialog).getByLabelText('Độ dài phần số')).toHaveValue('6');
      expect(within(dialog).getByLabelText('Số bắt đầu')).toHaveValue('346');
      expect(
        within(dialog).getByRole('combobox', { name: 'Chu kỳ đánh lại số' }),
      ).toHaveTextContent('Không đánh lại');
      expect(sampleOf(dialog)).toHaveTextContent('Số ví dụ: GBN-000346');
      expect(
        within(dialog).getByText(
          'Đã nhận ra: tiền tố GBN; mẫu: tiền tố, gạch ngang, số thứ tự; độ dài 6; số tiếp theo 346',
        ),
      ).toBeInTheDocument();
    });

    it('H24 reads a monthly number into a new cycle at 1 (3b)', async () => {
      renderNumbering();
      const dialog = await openSetup('Phiếu thu');

      await userEvent.type(
        within(dialog).getByLabelText('Số chứng từ gần nhất'),
        'PT2612/0345{Enter}',
      );

      expect(within(dialog).getByLabelText('Số bắt đầu')).toHaveValue('1');
      expect(sampleOf(dialog)).toHaveTextContent('Số ví dụ: PT2701/0001');
    });

    it('R31 keeps the form and says 3a when the number is not read', async () => {
      renderNumbering();
      const dialog = await openSetup('Phiếu thu');

      await userEvent.type(within(dialog).getByLabelText('Số chứng từ gần nhất'), 'PC/A{Enter}');

      expect(
        within(dialog).getByText(
          'Không nhận ra cách đánh số từ số PC/A. Hãy chọn một cách gợi ý hoặc gõ mẫu số',
        ),
      ).toBeInTheDocument();
      expect(within(dialog).getByLabelText('Tiền tố')).toHaveValue('PT');
    });

    it('H25 builds a pattern piece by piece, the sample following each change', async () => {
      renderNumbering();
      const dialog = await openSetup('Giấy báo nợ');

      await press('Bỏ Số thứ tự', dialog);
      await press('Bỏ gạch ngang', dialog);
      await press('Bỏ Tiền tố', dialog);
      await press('Năm 2 số', dialog);
      expect(within(dialog).getByRole('button', { name: 'Năm 2 số' })).toBeDisabled();
      await press('Tiền tố', dialog);
      await press('Chèn gạch ngang', dialog);
      await press('Chèn gạch ngang', dialog);
      expect(within(dialog).getAllByRole('button', { name: 'Bỏ gạch ngang' })).toHaveLength(2);
      await userEvent.click(within(dialog).getByLabelText('Mẫu số'));
      await userEvent.keyboard('{Backspace}');
      await press('Số thứ tự', dialog);
      const length = within(dialog).getByLabelText('Độ dài phần số');
      await userEvent.clear(length);
      await userEvent.type(length, '4');

      expect(sampleOf(dialog)).toHaveTextContent('Số ví dụ: 27GBN-0001');
    });

    it('R30 refuses a part typed a second time at once (5h)', async () => {
      renderNumbering();
      const dialog = await openSetup('Phiếu thu');

      await userEvent.type(within(dialog).getByLabelText('Mẫu số'), '{{YYYY}{Enter}');

      expect(
        within(dialog).getByText('Mẫu số có hai Năm 4 số. Hãy bỏ bớt một'),
      ).toBeInTheDocument();
    });

    it.each(['paste', 'type'] as const)(
      'BA-Q-079 refuses "PC-2027-2027" at once with 5h: %s',
      async (way) => {
        renderNumbering();
        const dialog = await openSetup('Phiếu thu');
        const box = within(dialog).getByLabelText('Mẫu số');
        await userEvent.click(box);
        await userEvent.keyboard('{Backspace>5/}');

        if (way === 'paste') await userEvent.paste('PC-2027-2027');
        else await userEvent.type(box, 'PC-2027-2027');

        expect(
          within(dialog).getByText('Mẫu số có hai Năm 4 số. Hãy bỏ bớt một'),
        ).toBeInTheDocument();
        expect(box).toHaveValue(way === 'paste' ? '' : 'PC-2027-202');
      },
    );

    it('BA-Q-079 turns a pasted number into pieces', async () => {
      renderNumbering();
      const dialog = await openSetup('Phiếu thu');
      const box = within(dialog).getByLabelText('Mẫu số');
      await userEvent.click(box);
      await userEvent.keyboard('{Backspace>5/}');

      await userEvent.paste('PC/2027/00001');

      expect(box).toHaveValue('');
      expect(within(dialog).getAllByRole('button', { name: 'Bỏ gạch chéo' })).toHaveLength(2);
      expect(sampleOf(dialog)).toHaveTextContent('Số ví dụ: PT/2027/00001');
    });

    it('BA-Q-079 checks the text left in the box on Lưu, and saves nothing', async () => {
      renderNumbering();
      const sent = answerWrite('put', 'setup', PT);
      const dialog = await openSetup('Phiếu thu');

      await userEvent.type(within(dialog).getByLabelText('Mẫu số'), '00001');
      await press('Lưu', dialog);

      expect(
        await within(dialog).findByText('Mẫu số có hai Số thứ tự. Hãy bỏ bớt một'),
      ).toBeInTheDocument();
      expect(sent).toEqual([]);
    });

    it('R49 takes no character a pattern cannot hold as it is typed', async () => {
      renderNumbering();
      const dialog = await openSetup('Phiếu thu');
      const box = within(dialog).getByLabelText('Mẫu số');

      await userEvent.type(box, '#');
      expect(box).toHaveValue('');
      expect(sampleOf(dialog)).toHaveTextContent('Số ví dụ: PT-2027-00001');
      await userEvent.keyboard('{Backspace>5/}');
      await userEvent.type(box, 'P@C%');
      expect(box).toHaveValue('PC');
    });

    it('a pasted text with such a character stays in the box and can be erased', async () => {
      renderNumbering();
      const dialog = await openSetup('Phiếu thu');
      const box = within(dialog).getByLabelText('Mẫu số');
      await userEvent.click(box);
      await userEvent.paste('##');
      expect(box).toHaveValue('##');

      await userEvent.keyboard('{Backspace}');
      expect(box).toHaveValue('#');
      await userEvent.keyboard('{Backspace}');
      expect(box).toHaveValue('');
    });

    it.each([
      ['paste', 'PC-##-001'],
      ['paste', '12345678901'],
      ['type', '1'],
    ] as const)('R50 refuses Lưu while the box keeps %s "%s"', async (way, text) => {
      renderNumbering();
      const sent = answerWrite('put', 'setup', PT);
      const dialog = await openSetup('Phiếu thu');
      const box = within(dialog).getByLabelText('Mẫu số');
      await userEvent.click(box);
      if (way === 'paste') await userEvent.paste(text);
      else await userEvent.keyboard(text);
      expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
      await press('Lưu', dialog);

      expect(await within(dialog).findByText(notRead(text))).toBeInTheDocument();
      expect(box).toHaveValue(text);
      expect(box).toHaveAttribute('aria-invalid', 'true');
      expect(sent).toEqual([]);

      await userEvent.clear(box);
      await waitFor(() => expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument());
      await press('Lưu', dialog);
      await waitFor(() => expect(sent).toHaveLength(1));
    });

    it('R50 keeps the text not read while a part is inserted or removed', async () => {
      renderNumbering();
      const dialog = await openSetup('Phiếu thu');
      const box = within(dialog).getByLabelText('Mẫu số');
      await userEvent.click(box);
      await userEvent.paste('##');
      await press('Tháng', dialog);
      expect(within(dialog).getByRole('button', { name: 'Bỏ Tháng' })).toBeInTheDocument();
      await press('Bỏ Tháng', dialog);

      expect(box).toHaveValue('##');
    });

    it('R50 tells only that sentence of the pattern, and a way chosen settles it', async () => {
      renderNumbering();
      const sent = answerWrite('put', 'setup', PT);
      const dialog = await openSetup('Phiếu thu');
      const box = within(dialog).getByLabelText('Mẫu số');
      await userEvent.click(box);
      await userEvent.keyboard('{Backspace>5/}');
      await userEvent.paste('PC-##-001');
      await press('Lưu', dialog);
      expect(await within(dialog).findByText(notRead('PC-##-001'))).toBeInTheDocument();
      expect(within(dialog).getAllByRole('alert')).toHaveLength(1);

      await userEvent.click(within(dialog).getByRole('radio', { name: /Liên tục/ }));
      expect(box).toHaveValue('');
      expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
      await press('Lưu', dialog);
      await waitFor(() => expect(sent).toHaveLength(1));
      expect(sent[0]).toMatchObject({ pattern: '{PREFIX}-{SEQ}' });
      expect(sent[0]).not.toHaveProperty('patternUnread');
    });

    it('E34 reads a number typed key by key, and tokens pasted, as before', async () => {
      renderNumbering();
      const dialog = await openSetup('Phiếu thu');
      const box = within(dialog).getByLabelText('Mẫu số');
      await userEvent.click(box);
      await userEvent.keyboard('{Backspace>5/}PC/2027/00001');
      expect(sampleOf(dialog)).toHaveTextContent('Số ví dụ: PT/2027/00001');

      await userEvent.keyboard('{Enter}{Backspace>5/}');
      await userEvent.paste('{PREFIX}-{SEQ}');
      expect(box).toHaveValue('');
      expect(sampleOf(dialog)).toHaveTextContent('Số ví dụ: PT-00001');
      expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
    });

    it('Backspace removes the last piece', async () => {
      renderNumbering();
      const dialog = await openSetup('Phiếu thu');

      await userEvent.click(within(dialog).getByLabelText('Mẫu số'));
      await userEvent.keyboard('{Backspace}');

      expect(
        within(dialog).queryByRole('button', { name: 'Bỏ Số thứ tự' }),
      ).not.toBeInTheDocument();
      expect(within(dialog).getByRole('button', { name: 'Số thứ tự' })).toBeEnabled();
    });

    it('R23 R26 R27 checks before sending (5a, 5d, 5e)', async () => {
      renderNumbering();
      const sent = answerWrite('put', 'setup', PT);
      const dialog = await openSetup('Phiếu thu');

      await press('Bỏ Số thứ tự', dialog);
      const length = within(dialog).getByLabelText('Độ dài phần số');
      await userEvent.clear(length);
      await userEvent.type(length, '2');
      const start = within(dialog).getByLabelText('Số bắt đầu');
      await userEvent.clear(start);
      await userEvent.type(start, '0');
      await press('Lưu', dialog);

      expect(
        await within(dialog).findByText('Mẫu số chưa có Số thứ tự. Hãy thêm Số thứ tự vào mẫu số'),
      ).toBeInTheDocument();
      expect(
        within(dialog).getByText('Độ dài phần số phải từ 3 đến 10 chữ số. Hãy nhập lại'),
      ).toBeInTheDocument();
      expect(
        within(dialog).getByText('Số bắt đầu phải từ 1 trở lên. Hãy nhập lại'),
      ).toBeInTheDocument();
      expect(sent).toEqual([]);
    });

    it('R24 R28 checks the year of a yearly cycle and the prefix (5b, 5f)', async () => {
      renderNumbering();
      const dialog = await openSetup('Phiếu thu');

      await press('Bỏ Năm 4 số', dialog);
      await userEvent.clear(within(dialog).getByLabelText('Tiền tố'));
      await press('Lưu', dialog);

      expect(
        await within(dialog).findByText(
          'Đánh lại theo năm thì mẫu số phải có Năm 4 số hoặc Năm 2 số. Hãy sửa mẫu số',
        ),
      ).toBeInTheDocument();
      expect(
        within(dialog).getByText('Mẫu số có Tiền tố mà chưa nhập tiền tố. Hãy nhập tiền tố'),
      ).toBeInTheDocument();
    });

    it('R29 tells 5g of the backend under the date', async () => {
      renderNumbering();
      server.use(
        http.put('*/api/backend/numbering-rules/setup', () =>
          refusal(EApiErrorCode.NumberingEffectiveDateTaken, ['Phiếu thu', '01/01/2027']),
        ),
      );
      const dialog = await openSetup('Phiếu thu');
      await press('Lưu', dialog);

      expect(
        await within(dialog).findByText(
          'Phiếu thu đã có quy tắc đánh số hiệu lực từ ngày 01/01/2027. Hãy chọn ngày hiệu lực khác',
        ),
      ).toBeInTheDocument();
    });

    it('QT-73 h leaves the date open on a rule that replaces a later one', async () => {
      const later: INumberingRow = {
        ...PC,
        rules: [makeRule({ id: 'r-pc-2', prefix: 'PC', effectiveFrom: '2028-01-01' }), ...PC.rules],
      };
      renderNumbering({ screen: { rows: [later] } });
      await userEvent.click(await screen.findByRole('button', { name: 'Thiết lập' }));
      const dialog = await screen.findByRole('dialog', { name: 'Thiết lập đánh số Phiếu chi' });

      expect(within(dialog).getByLabelText('Hiệu lực từ ngày')).not.toHaveAttribute('readonly');
      expect(within(dialog).queryByText('Cố định là 01/01/2027')).not.toBeInTheDocument();

      await userEvent.clear(within(dialog).getByLabelText('Hiệu lực từ ngày'));
      await press('Lưu', dialog);
      expect(
        await within(dialog).findByText('Chưa nhập Hiệu lực từ ngày. Hãy nhập Hiệu lực từ ngày'),
      ).toBeInTheDocument();
    });

    it('H42 prints the fiscal year that holds the date, in the sample and in each way', async () => {
      const later: INumberingRow = {
        ...PC,
        rules: [makeRule({ id: 'r-pc-2', prefix: 'PT', effectiveFrom: '2027-04-01' }), ...PC.rules],
      };
      renderNumbering({ screen: { rows: [later] }, years: [APRIL_YEAR] });
      await userEvent.click(await screen.findByRole('button', { name: 'Thiết lập' }));
      const dialog = await screen.findByRole('dialog', { name: 'Thiết lập đánh số Phiếu chi' });

      await waitFor(() => expect(sampleOf(dialog)).toHaveTextContent('Số ví dụ: PT-2028-00001'));
      const ways = await within(dialog).findAllByRole('radio');
      expect(ways.map((way) => way.closest('label')?.textContent)).toEqual([
        expect.stringContaining('PT-2028-00001'),
        expect.stringContaining('PT2804/0001'),
        expect.stringContaining('PT-000001'),
      ]);
    });

    it('E39 shows no sample number while the fiscal years are being read', async () => {
      renderNumbering();
      server.use(http.get('*/api/backend/fiscal-years', async () => delay('infinite')));
      const dialog = await openSetup('Phiếu thu');

      const ways = await within(dialog).findAllByRole('radio');
      expect(ways.map((way) => way.closest('label')?.textContent)).toEqual([
        'Theo năm (gợi ý mặc định)Đã tự chọn',
        'Theo năm và tháng',
        'Liên tục, không đánh lại',
      ]);
      expect(within(dialog).queryByText(/^Số ví dụ: /)).not.toBeInTheDocument();
    });

    it('E39 says that the fiscal years could not be read, and reads them again', async () => {
      const db = renderNumbering({ years: null });
      const dialog = await openSetup('Phiếu thu');

      const reload = await within(dialog).findByRole('button', { name: 'Tải lại' });
      expect(within(dialog).queryByText(/PT-2027-00001/)).not.toBeInTheDocument();
      db.years = [];
      await userEvent.click(reload);

      expect(await within(dialog).findByText('Số ví dụ: PT-2027-00001')).toBeInTheDocument();
      expect(within(dialog).queryByRole('button', { name: 'Tải lại' })).not.toBeInTheDocument();
    });

    it('E39 a lost connection while they are read is no lost save (MSG-CHUNG-35)', async () => {
      renderNumbering();
      server.use(http.get('*/api/backend/fiscal-years', () => HttpResponse.error()));
      const dialog = await openSetup('Phiếu thu');

      expect(
        await within(dialog).findByText(
          'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại',
        ),
      ).toBeInTheDocument();
      expect(within(dialog).getByRole('button', { name: 'Tải lại' })).toBeInTheDocument();
      expect(within(dialog).queryByText(/Dữ liệu chưa được lưu/)).not.toBeInTheDocument();
    });

    it('H36 sets up the journal numbers: Theo năm and 1 fixed, no ways', async () => {
      renderNumbering({ company: mindraFixture });
      const sent = answerWrite('put', 'setup', JOURNAL);
      const dialog = await openSetup('Số bút toán');

      expect(within(dialog).getByText('Gõ mẫu riêng.')).toBeInTheDocument();
      expect(within(dialog).queryByRole('radio')).not.toBeInTheDocument();
      expect(within(dialog).queryByLabelText('Loại chứng từ')).not.toBeInTheDocument();
      expect(within(dialog).queryByLabelText('Số chứng từ gần nhất')).not.toBeInTheDocument();
      expect(within(dialog).getByLabelText('Chu kỳ đánh lại số')).toHaveAttribute('readonly');
      expect(within(dialog).getByLabelText('Số bắt đầu')).toHaveAttribute('readonly');
      const prefix = within(dialog).getByLabelText('Tiền tố');
      await userEvent.clear(prefix);
      await userEvent.type(prefix, 'SBT');
      await press('Lưu', dialog);

      expect(
        await screen.findByText('Đã thiết lập đánh số bút toán của Mindra'),
      ).toBeInTheDocument();
      expect(sent[0]).toMatchObject({
        voucherTypeId: null,
        prefix: 'SBT',
        resetCycle: ENumberResetCycle.Yearly,
        startNumber: 1,
      });
    });
  });

  describe('Đổi từ ngày', () => {
    const openChange = async (name = 'Phiếu chi'): Promise<HTMLElement> => {
      await press('Đổi từ ngày', await rowOf(name));
      return screen.findByRole('dialog', { name: `Đổi từ ngày: ${name}` });
    };
    const askedChange = () => screen.queryByRole('dialog', { name: /^Đổi cách đánh số/ });

    it('H30 checks, then asks, then saves and says the new date', async () => {
      renderNumbering();
      const calls = answerChange(PC);
      const dialog = await openChange();

      expect(
        within(dialog).getByText(
          'Quy tắc đang dùng đánh lại theo năm, đã cấp tới PC-2027-00128. Quy tắc mới chỉ áp dụng cho chứng từ có ngày từ ngày hiệu lực.',
        ),
      ).toBeInTheDocument();
      expect(within(dialog).getByLabelText('Số bắt đầu')).toHaveAttribute('readonly');
      await userEvent.type(within(dialog).getByLabelText('Ngày hiệu lực mới'), '01/01/2028');
      await userEvent.click(
        await within(dialog).findByRole('radio', { name: /Theo năm và tháng/ }),
      );
      await press('Lưu', dialog);
      const question = await screen.findByRole('dialog', {
        name: 'Đổi cách đánh số Phiếu chi từ ngày 01/01/2028?',
      });
      expect(calls.checked).toHaveLength(1);
      expect(calls.sent).toEqual([]);
      await press('Đổi từ ngày', question);

      expect(
        await screen.findByText('Đã đổi cách đánh số Phiếu chi từ 01/01/2028'),
      ).toBeInTheDocument();
      const expected = {
        voucherTypeId: 't-pc',
        pattern: '{PREFIX}{YY}{MM}/{SEQ}',
        resetCycle: ENumberResetCycle.Monthly,
        startNumber: 1,
        effectiveFrom: '2028-01-01',
      };
      expect(calls.checked[0]).toMatchObject(expected);
      expect(calls.sent[0]).toMatchObject(expected);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('names an empty date as the form labels it (MSG-CHUNG-14)', async () => {
      renderNumbering();
      const dialog = await openChange();

      await press('Lưu', dialog);

      expect(
        await within(dialog).findByText('Chưa nhập Ngày hiệu lực mới. Hãy nhập Ngày hiệu lực mới'),
      ).toBeInTheDocument();
    });

    it('E35, E36 follows the date to its fiscal year, or to the calendar one', async () => {
      renderNumbering({ years: [APRIL_YEAR] });
      const dialog = await openChange();
      const date = within(dialog).getByLabelText('Ngày hiệu lực mới');
      await userEvent.click(
        await within(dialog).findByRole('radio', { name: /Theo năm và tháng/ }),
      );
      await userEvent.type(date, '01/05/2027');
      expect(sampleOf(dialog)).toHaveTextContent('Số ví dụ: PT2805/0001');

      await userEvent.clear(date);
      await userEvent.type(date, '01/01/2030');
      expect(sampleOf(dialog)).toHaveTextContent('Số ví dụ: PT3001/0001');
    });

    it('E24 keeps the dialog and its data on "Không"', async () => {
      renderNumbering();
      const calls = answerChange(PC);
      const dialog = await openChange();
      await userEvent.type(within(dialog).getByLabelText('Ngày hiệu lực mới'), '01/01/2028');
      await press('Lưu', dialog);

      await press('Không', await screen.findByRole('dialog', { name: /^Đổi cách đánh số/ }));

      expect(screen.getByRole('dialog', { name: 'Đổi từ ngày: Phiếu chi' })).toBeInTheDocument();
      expect(within(dialog).getByLabelText('Ngày hiệu lực mới')).toHaveValue('01/01/2028');
      expect(calls.checked).toHaveLength(1);
      expect(calls.sent).toEqual([]);
    });

    it('R37 tells 3b before asking, and leaves out what was not given yet', async () => {
      const lockedGbn: INumberingRow = {
        ...GBN,
        rules: GBN.rules.map((rule) => ({ ...rule, isLocked: true })),
      };
      renderNumbering({ screen: { rows: [lockedGbn, PC, PT, JOURNAL] } });
      const sent = refuseChangeCheck(EApiErrorCode.NumberingEffectiveDatePast);
      const dialog = await openChange('Giấy báo nợ');

      expect(
        within(dialog).getByText(
          'Quy tắc đang dùng không đánh lại. Quy tắc mới chỉ áp dụng cho chứng từ có ngày từ ngày hiệu lực.',
        ),
      ).toBeInTheDocument();
      const date = within(dialog).getByLabelText('Ngày hiệu lực mới');
      await userEvent.clear(date);
      await userEvent.type(date, '20/12/2026');
      await press('Lưu', dialog);

      expect(
        await within(dialog).findByText(
          'Ngày hiệu lực mới không được trước ngày hôm nay. Hãy chọn từ hôm nay trở đi',
        ),
      ).toBeInTheDocument();
      expect(askedChange()).not.toBeInTheDocument();
      expect(sent).toEqual(['?checkOnly=true']);
    });

    it('R38 tells the yearly 3a under the date before asking', async () => {
      renderNumbering();
      const sent = refuseChangeCheck(EApiErrorCode.NumberingNotNextCycle, ['YEARLY', '01/01/2028']);
      const dialog = await openChange();
      await userEvent.type(within(dialog).getByLabelText('Ngày hiệu lực mới'), '01/02/2028');
      await press('Lưu', dialog);

      expect(
        await within(dialog).findByText(
          'Quy tắc đang dùng đánh lại theo năm. Ngày hiệu lực mới phải là 01/01/2028. Hãy chọn lại',
        ),
      ).toBeInTheDocument();
      expect(askedChange()).not.toBeInTheDocument();
      expect(sent).toEqual(['?checkOnly=true']);
    });

    it('H32 goes on counting when both rules never restart (QT-73 d)', async () => {
      const lockedGbn: INumberingRow = {
        ...GBN,
        rules: GBN.rules.map((rule) => ({ ...rule, isLocked: true })),
        lastIssuedNumber: 'GBN-000350',
        lastIssued: 350,
      };
      renderNumbering({ screen: { rows: [lockedGbn, PC, PT, JOURNAL] } });
      const dialog = await openChange('Giấy báo nợ');

      expect(
        within(dialog).getByText(
          'Quy tắc đang dùng không đánh lại, đã cấp tới GBN-000350. Quy tắc mới chỉ áp dụng cho chứng từ có ngày từ ngày hiệu lực.',
        ),
      ).toBeInTheDocument();
      expect(sampleOf(dialog)).toHaveTextContent('Số ví dụ: GBN-000351');
    });
  });

  describe('Xóa', () => {
    const openDelete = async (): Promise<HTMLElement> => {
      await press('Thao tác khác của Giấy báo nợ', await rowOf('Giấy báo nợ'));
      await userEvent.click(await screen.findByRole('menuitem', { name: 'Xóa' }));
      return screen.findByRole('dialog', {
        name: 'Xóa quy tắc đánh số Giấy báo nợ từ 01/01/2027?',
      });
    };

    it('H34 asks first, deletes and says so', async () => {
      renderNumbering();
      const deleted: string[] = [];
      server.use(
        http.delete('*/api/backend/numbering-rules/:id', ({ params }) => {
          deleted.push(String(params.id));
          return HttpResponse.json(GBN);
        }),
      );
      const question = await openDelete();
      expect(within(question).getByText('Việc này không hoàn tác được')).toBeInTheDocument();

      await press('Xóa', question);

      expect(
        await screen.findByText('Đã xóa quy tắc đánh số Giấy báo nợ từ 01/01/2027'),
      ).toBeInTheDocument();
      expect(deleted).toEqual(['r-gbn']);
    });

    it('R44 deletes nothing on "Không"', async () => {
      renderNumbering();
      const question = await openDelete();

      await press('Không', question);

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('E37 a company made inactive meanwhile leaves Xóa 2a without its advice', async () => {
      const { queryClient } = renderNumbering();
      await press('Thao tác khác của Phiếu chi', await rowOf('Phiếu chi'));
      await userEvent.click(await screen.findByRole('menuitem', { name: 'Xóa' }));
      const dialog = await screen.findByRole('dialog');
      expect(dialog).toHaveTextContent(/Hãy bấm Đổi từ ngày/);

      queryClient.setQueryData(sessionOptions.queryKey, (session) =>
        session ? { ...session, activeCompany: INACTIVE } : session,
      );

      await waitFor(() => expect(dialog).not.toHaveTextContent(/Hãy/));
      expect(dialog).toHaveTextContent('Quy tắc đã dùng để cấp số nên không xóa được');
    });

    it.each([
      {
        who: 'with Sửa',
        actions: [View, Update, Delete],
        text: 'Quy tắc đã dùng để cấp số nên không xóa được. Hãy bấm Đổi từ ngày để đặt cách đánh số mới',
      },
      {
        who: 'without Sửa',
        actions: [View, Delete],
        text: 'Quy tắc đã dùng để cấp số nên không xóa được. Hãy nhờ người có quyền Sửa đổi từ ngày',
      },
    ])('R42 tells Xóa 2a at once on a locked rule, asking nothing: $who', async (given) => {
      renderNumbering({ actions: given.actions });

      await press('Thao tác khác của Phiếu chi', await rowOf('Phiếu chi'));
      await userEvent.click(await screen.findByRole('menuitem', { name: 'Xóa' }));

      const box = await screen.findByRole('dialog', {
        name: 'Chưa xóa được quy tắc đánh số Phiếu chi',
      });
      expect(within(box).getByText(given.text)).toBeInTheDocument();
      expect(within(box).queryByRole('button', { name: 'Xóa' })).not.toBeInTheDocument();
      await press('Đóng', box);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('R42 tells Xóa 2a in the question when the rule was locked meanwhile', async () => {
      renderNumbering();
      server.use(
        http.delete('*/api/backend/numbering-rules/:id', () =>
          refusal(EApiErrorCode.NumberingRuleInUse),
        ),
      );
      const question = await openDelete();

      await press('Xóa', question);

      expect(
        await within(question).findByText(
          'Quy tắc đã dùng để cấp số nên không xóa được. Hãy bấm Đổi từ ngày để đặt cách đánh số mới',
        ),
      ).toBeInTheDocument();
    });

    it('offers no Xóa on a suggestion with no row', async () => {
      renderNumbering();

      expect(
        within(await rowOf('Phiếu thu')).queryByRole('button', { name: /Thao tác khác/ }),
      ).not.toBeInTheDocument();
    });
  });

  describe('a date that does not exist (US-18 R11, MSG-CHUNG-16)', () => {
    it('is refused under "Hiệu lực từ ngày" of Thiết lập', async () => {
      const later: INumberingRow = {
        ...PC,
        rules: [makeRule({ id: 'r-pc-2', prefix: 'PC', effectiveFrom: '2028-01-01' }), ...PC.rules],
      };
      renderNumbering({ screen: { rows: [later] } });
      const sent = answerWrite('put', 'setup', later);
      await userEvent.click(await screen.findByRole('button', { name: 'Thiết lập' }));
      const dialog = await screen.findByRole('dialog', { name: 'Thiết lập đánh số Phiếu chi' });
      const box = within(dialog).getByLabelText('Hiệu lực từ ngày');
      const thisYear = new Date().getFullYear();
      await retypeDay(box, '31/06/2027');
      // The sample reads the date as empty: the number of today.
      expect(sampleOf(dialog)).toHaveTextContent(`PC-${thisYear}-00001`);
      await press('Lưu', dialog);

      await expectDayRefused(box, 'Hiệu lực từ ngày', '31/06/2027');
      expect(sent).toEqual([]);
    });

    it('is refused under "Ngày hiệu lực mới" of Đổi từ ngày, asking nothing', async () => {
      renderNumbering();
      const calls = answerChange(PC);
      await press('Đổi từ ngày', await rowOf('Phiếu chi'));
      const dialog = await screen.findByRole('dialog', { name: 'Đổi từ ngày: Phiếu chi' });
      const box = within(dialog).getByLabelText('Ngày hiệu lực mới');
      await retypeDay(box, '31/06/2027');
      await press('Lưu', dialog);

      await expectDayRefused(box, 'Ngày hiệu lực mới', '31/06/2027');
      expect(calls).toEqual({ checked: [], sent: [] });

      await userEvent.clear(box);
      expect(
        within(dialog).queryByText(dayInvalidText('Ngày hiệu lực mới')),
      ).not.toBeInTheDocument();
    });

    it('leaves the sentence of the sample out, and reads the latest number all the same', async () => {
      renderNumbering();
      await press('Đổi từ ngày', await rowOf('Phiếu chi'));
      const dialog = await screen.findByRole('dialog', { name: 'Đổi từ ngày: Phiếu chi' });
      const box = within(dialog).getByLabelText('Ngày hiệu lực mới');
      await retypeDay(box, '01/01/2028');
      expect(await within(dialog).findByText(/có ngày từ 01\/01\/2028/)).toBeInTheDocument();
      await retypeDay(box, '31/06/2027');

      expect(within(dialog).queryByText(/đầu tiên có ngày từ/)).not.toBeInTheDocument();
      const latest = within(dialog).getByLabelText('Số chứng từ gần nhất');
      await userEvent.type(latest, 'PT-2027-00128{Enter}');
      expect(await within(dialog).findByText(/số tiếp theo 129/)).toBeInTheDocument();
    });
  });
});
