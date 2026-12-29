import { EApiErrorCode, EAuditObjectType, ECatalogStatus, EProjectStatus } from '@finny/shared';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  chooseInRow,
  FIN02_PROJECT,
  FIN02_REGULATION,
  FIN02_VOUCHER_TYPE,
  hoanLongFixture,
  makeAttachmentRule,
  makeCashSource,
  makeCurrency,
  makeDefaultAccount,
  makeProject,
  makeSubItem,
  makeVoucherType,
  mindraFixture,
  press,
  pressInRow,
  renderFin02App,
  serveFin02,
  server,
  stubModalDialogs,
  typeIn,
} from '@/test-utils';

import { routes } from './router';

const LEAVE = 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?';
const NO_ANSWER = 504;
const READ_AT = '2027-01-12T03:05:00.000Z';
/** 11:00 on 12/01/2027 in Vietnam. */
const SAVED_AT = '2027-01-12T04:00:00.000Z';
const WHO = ['Trần Thị B', 'CHIEF_ACCOUNTANT', SAVED_AT];

/** A refusal names some record: what each is called is checked in stale-record-text.test.ts. */
const refuse = (code: EApiErrorCode, mentions = [EAuditObjectType.Currency, 'USD', '', ...WHO]) =>
  HttpResponse.json({ code, message: 'refused', mentions }, { status: 409 });
const CHANGED =
  'Loại tiền USD đã được Trần Thị B, Kế toán trưởng, đổi lúc 11:00 12/01/2027. Hãy tải lại trang để xem bản mới nhất';
const REMOVED =
  'Loại tiền USD đã được Trần Thị B, Kế toán trưởng, xóa lúc 11:00 12/01/2027. Hãy tải lại trang';
const DONE_BY_SOMEONE_ELSE = 'Việc này vừa được người khác làm. Hãy tải lại trang';

type TAnswer = () => Response | Promise<Response>;

/** Answers each write with the next of `answers`; keeps what every one of them asked. */
const answerWrites = (...answers: TAnswer[]) => {
  const sent: unknown[] = [];
  server.use(
    http.all('*/api/backend/*', async ({ request }) => {
      if (request.method === 'GET') return undefined;
      const { pathname, search } = new URL(request.url);
      const text = await request.text();
      sent.push([request.method, pathname + search, text ? (JSON.parse(text) as unknown) : null]);
      return answers.shift()?.() ?? HttpResponse.error();
    }),
  );
  return sent;
};

/**
 * Enter in a field of a form, as a browser takes it: a press of the button that submits the form,
 * wherever it is, and nothing at all while that button is dimmed. user-event submits even then.
 */
const pressEnter = (field: HTMLElement): void => {
  if (!fireEvent.keyDown(field, { key: 'Enter' })) return;
  const { form } = field as HTMLInputElement;
  [...(form?.elements ?? [])]
    .find((control) => control instanceof HTMLButtonElement && control.type === 'submit')
    ?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
};

const openPage = (route: string, reads: Record<string, unknown> = {}) => {
  serveFin02();
  server.use(
    ...Object.entries(reads).map(([path, answer]) =>
      http.get(`*/api/backend${path}`, () => HttpResponse.json(answer as object)),
    ),
  );
  return renderFin02App({ routes, route });
};

/** "Sửa" of a row: a button of it, or in its menu. */
const editRow = async (row: RegExp): Promise<void> => {
  const inRow = within(await screen.findByRole('row', { name: row }));
  if (inRow.queryByRole('button', { name: 'Sửa' })) await pressInRow(row, 'Sửa');
  else await chooseInRow(row, 'Sửa');
};

const USD = makeCurrency({ code: 'USD', isBase: false, isUsed: false, updatedAt: READ_AT });
const SOURCE = makeCashSource({ updatedAt: READ_AT });
const PROJECT = makeProject({ updatedAt: READ_AT });
const TYPE = makeVoucherType({ isUsed: false, hasDocuments: false, updatedAt: READ_AT });
const OWN_RULE = makeAttachmentRule({
  id: 'rule-mdr',
  company: { id: mindraFixture.id, name: 'Mindra' },
  updatedAt: READ_AT,
});
const TYPE_WITH_RULES = { ...FIN02_VOUCHER_TYPE, attachmentRules: [OWN_RULE], updatedAt: READ_AT };
const SUB_ITEM = makeSubItem({ updatedAt: READ_AT });
const OWN_DEFAULT = makeDefaultAccount({
  company: { id: hoanLongFixture.id, name: hoanLongFixture.name },
  updatedAt: READ_AT,
});

interface IEditForm {
  route: string;
  reads: Record<string, unknown>;
  open: () => Promise<void>;
  change: (form: HTMLElement) => Promise<void>;
  /** The field Enter is pressed in: one of a single line. */
  field: string | RegExp;
  saved: object;
  said: string;
}

const pickAnyType = async (form: HTMLElement): Promise<void> => {
  await userEvent.click(within(form).getByRole('combobox', { name: 'Loại chứng từ' }));
  await userEvent.click(await screen.findByRole('option', { name: 'Mọi loại chứng từ' }));
};

const EDIT_FORMS: Record<string, IEditForm> = {
  'loại tiền': {
    route: '/catalogs/currencies',
    reads: { '/currencies': [USD] },
    open: async () => editRow(/^USD /),
    change: typeIn('Tên loại tiền'),
    field: 'Tên loại tiền',
    saved: USD,
    said: 'Đã lưu loại tiền USD',
  },
  'nguồn tiền': {
    route: '/catalogs/cash-sources',
    reads: { '/cash-sources': [SOURCE] },
    open: async () => editRow(/^VCB-HL /),
    change: typeIn('Tên nguồn tiền'),
    field: 'Tên nguồn tiền',
    saved: { warnings: [], source: SOURCE },
    said: 'Đã lưu nguồn tiền VCB-HL',
  },
  'quy chế': {
    route: '/catalogs/accounting-policies',
    reads: {},
    open: async () => editRow(/01\/2027/),
    change: typeIn('Nội dung'),
    field: 'Nội dung',
    saved: FIN02_REGULATION,
    said: 'Đã lưu quy chế 01/2027/QC-HL',
  },
  'dự án': {
    route: '/catalogs/projects',
    reads: { '/projects': [PROJECT] },
    open: async () => editRow(/^DA-2027-01 /),
    change: typeIn('Tên dự án'),
    field: 'Tên dự án',
    saved: PROJECT,
    said: 'Đã lưu dự án DA-2027-01',
  },
  'hạng mục con': {
    route: `/catalogs/projects/${FIN02_PROJECT.id}`,
    reads: { '/projects/:id': { ...FIN02_PROJECT, subItems: [SUB_ITEM] } },
    open: async () => editRow(/^GD /),
    change: typeIn(/^Tên hạng mục con/),
    field: /^Tên hạng mục con/,
    saved: SUB_ITEM,
    said: 'Đã lưu hạng mục con Thiết kế giao diện',
  },
  'quy định đính kèm': {
    route: `/catalogs/voucher-types/${TYPE_WITH_RULES.id}`,
    reads: { '/voucher-types/:id': TYPE_WITH_RULES },
    open: async () => editRow(/^Mindra/),
    change: typeIn('Ghi chú'),
    // "Ghi chú" has several lines: Enter there starts a new one.
    field: 'Cần đính kèm',
    saved: OWN_RULE,
    said: 'Đã lưu quy định riêng của Mindra cho Phiếu chi',
  },
  'tài khoản ngầm định': {
    route: '/catalogs/default-accounts',
    reads: { '/default-accounts': [OWN_DEFAULT] },
    open: async () => editRow(/Phiếu chi/),
    change: pickAnyType,
    field: 'Pháp nhân',
    saved: OWN_DEFAULT,
    said: 'Đã lưu tài khoản ngầm định Phiếu chi, Tiền',
  },
  'loại chứng từ, trang chi tiết': {
    route: `/catalogs/voucher-types/${TYPE_WITH_RULES.id}`,
    reads: { '/voucher-types/:id': { ...TYPE_WITH_RULES, attachmentRules: [] } },
    open: async () => press('Sửa'),
    change: typeIn('Tên loại chứng từ'),
    field: 'Tên loại chứng từ',
    saved: { ...TYPE_WITH_RULES, attachmentRules: [] },
    said: 'Đã lưu loại chứng từ PC',
  },
};

/** The form of a row, open and changed: a dialog, or the page itself for a voucher type. */
const openForm = async ({ route, reads, open, change, field }: IEditForm) => {
  openPage(route, reads);
  await open();
  const form = screen.queryByRole('dialog') ?? document.body;
  await change(form);
  const box = within(form).getByLabelText<HTMLInputElement>(field);
  return { form, box, save: () => within(form).getByRole('button', { name: 'Lưu' }) };
};

/** What the user sees in every field of the form. */
const readForm = (box: HTMLInputElement): unknown[] =>
  [...(box.form?.elements ?? [])].map((control) =>
    control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement
      ? [control.id, control.value, control instanceof HTMLInputElement && control.checked]
      : control.textContent,
  );

beforeEach(() => {
  stubModalDialogs();
  Element.prototype.scrollIntoView = vi.fn();
});

describe('US-03 E147 the keyboard around a save refused (FIN-02 mục 2.3 dòng 8)', () => {
  it.each(Object.entries(EDIT_FORMS))(
    '%s: Enter sends once, again after a refusal or no answer, and Esc then asks',
    async (_name, page) => {
      let answer = (): void => undefined;
      const held = new Promise<void>((resolve) => {
        answer = resolve;
      });
      const sent = answerWrites(
        async () => {
          await held;
          return refuse(EApiErrorCode.RecordChanged);
        },
        () => refuse(EApiErrorCode.RecordChanged),
        () => HttpResponse.json({ message: 'no answer' }, { status: NO_ANSWER }),
        () => HttpResponse.json(page.saved),
      );
      const { form, box, save } = await openForm(page);
      const typed = readForm(box);

      // a, b: one write; the button is dimmed, so a second Enter sends nothing.
      pressEnter(box);
      await waitFor(() => expect(save()).toBeDisabled());
      pressEnter(box);
      await waitFor(() => expect(sent).toHaveLength(1));
      answer();
      expect(await within(form).findByText(CHANGED)).toBeInTheDocument();
      expect(sent).toEqual([
        [
          expect.any(String),
          expect.any(String),
          expect.objectContaining({ expectedUpdatedAt: READ_AT }),
        ],
      ]);
      expect(readForm(box)).toEqual(typed);

      // d: "Hủy" on the page of a voucher type, where Esc closes nothing.
      if (form === document.body) await press('Hủy');
      else await userEvent.keyboard('{Escape}');
      await press('Ở lại', await screen.findByRole('dialog', { name: LEAVE }));
      expect(within(form).getByText(CHANGED)).toBeInTheDocument();
      expect(readForm(box)).toEqual(typed);

      // c: the same reading and the same content each time.
      pressEnter(box);
      await waitFor(() => expect(sent).toHaveLength(2));
      expect(await within(form).findByText(CHANGED)).toBeInTheDocument();
      pressEnter(box);
      await waitFor(() => expect(sent).toHaveLength(3));
      await waitFor(() => expect(save()).toBeEnabled());
      expect(readForm(box)).toEqual(typed);
      pressEnter(box);

      expect(await screen.findAllByText(page.said)).toHaveLength(1);
      expect(sent).toHaveLength(4);
      expect(sent.slice(1)).toEqual([sent[0], sent[0], sent[0]]);
      await waitFor(() => expect(screen.queryByRole('button', { name: 'Lưu' })).toBeNull());
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    },
  );

  it.each([
    ['loại tiền', /^USD /, 'Xóa'],
    ['nguồn tiền', /^VCB-HL /, 'Xóa'],
    ['quy chế', /01\/2027/, 'Xóa'],
    ['dự án', /^DA-2027-01 /, 'Xóa'],
    ['hạng mục con', /^GD /, 'Xóa'],
    ['quy định đính kèm', /^Mindra/, 'Xóa'],
    ['tài khoản ngầm định', /Phiếu chi/, 'Ngừng dùng'],
  ])(
    '%s: Esc closes a refused question, asks nothing and sends nothing',
    async (name, row, action) => {
      const page = EDIT_FORMS[name];
      if (!page) throw new Error(`No ${name}`);
      const sent = answerWrites(() => refuse(EApiErrorCode.RecordChanged));
      openPage(page.route, page.reads);
      const inRow = within(await screen.findByRole('row', { name: row }));
      if (inRow.queryByRole('button', { name: action })) await pressInRow(row, action);
      else await chooseInRow(row, action);
      const dialog = await screen.findByRole('dialog');
      await press(action, dialog);
      expect(await within(dialog).findByText(CHANGED)).toBeInTheDocument();

      await userEvent.keyboard('{Escape}');

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(sent).toHaveLength(1);
    },
  );
});

interface IListPage {
  /** With every status shown, and the row selected as after a save. */
  route: string;
  path: string;
  row: object;
  rowName: RegExp;
  /** What the other person saved in it. */
  theirs: object;
  /** The row once they stopped it, the word that says so and the press they were first at. */
  stopped: { status: string; label: string; action: string; code: EApiErrorCode } | null;
}

const THEIRS = 'Của người khác';
const stoppedAs = (code: EApiErrorCode) => ({
  status: ECatalogStatus.Inactive,
  label: 'Ngừng dùng',
  action: 'Ngừng dùng',
  code,
});

const LISTS: Record<string, IListPage> = {
  'loại tiền': {
    route: '/catalogs/currencies?currency=USD',
    path: '/currencies',
    row: USD,
    rowName: /^USD /,
    theirs: { name: THEIRS },
    stopped: stoppedAs(EApiErrorCode.CurrencyStatusChanged),
  },
  'nguồn tiền': {
    route: `/catalogs/cash-sources?status=all&source=${SOURCE.id}`,
    path: '/cash-sources',
    row: SOURCE,
    rowName: /^VCB-HL /,
    theirs: { name: THEIRS },
    stopped: stoppedAs(EApiErrorCode.CashSourceStatusChanged),
  },
  'quy chế': {
    route: `/catalogs/accounting-policies?regulation=${FIN02_REGULATION.id}`,
    path: '/accounting-regulations',
    row: FIN02_REGULATION,
    rowName: /QC-HL/,
    theirs: { documentNo: `QC-HL ${THEIRS}` },
    stopped: null,
  },
  'dự án': {
    route: `/catalogs/projects?status=all&project=${PROJECT.id}`,
    path: '/projects',
    row: PROJECT,
    rowName: /^DA-2027-01 /,
    theirs: { name: THEIRS },
    stopped: {
      status: EProjectStatus.Closed,
      label: 'Đã đóng',
      action: 'Đóng dự án',
      code: EApiErrorCode.ProjectStatusChanged,
    },
  },
  'loại chứng từ': {
    route: `/catalogs/voucher-types?status=ALL&type=${TYPE.id}`,
    path: '/voucher-types',
    row: TYPE,
    rowName: /^PC /,
    theirs: { name: THEIRS },
    stopped: stoppedAs(EApiErrorCode.VoucherTypeStatusChanged),
  },
  'tài khoản ngầm định': {
    route: `/catalogs/default-accounts?status=ALL&row=${OWN_DEFAULT.id}`,
    path: '/default-accounts',
    row: OWN_DEFAULT,
    rowName: /Phiếu chi/,
    theirs: { account: { id: 'acc-1112', code: THEIRS, name: 'Ngoại tệ' } },
    stopped: stoppedAs(EApiErrorCode.DefaultAccountStatusChanged),
  },
};

/** A row nobody touched, whatever a list calls its rows by. */
const OTHER = {
  id: 'khac',
  code: 'KHAC',
  documentNo: 'KHAC',
  voucherType: { id: 'vt-khac', code: 'KHAC', name: 'KHAC' },
  isBase: false,
};

describe('US-03 E149 a list loaded again after a refusal (FIN-01 mục 6 dòng 7, 12)', () => {
  /** Loads the page as F5 does: nothing of the one before is left but the address. */
  const load = ({ route, path }: IListPage, rows: object[]): void => {
    cleanup();
    openPage(route, { [path]: rows });
  };
  const rowOf = async ({ rowName }: IListPage) => screen.findByRole('row', { name: rowName });
  const refusedOn = async (page: IListPage, action: string, answer: TAnswer, said: string) => {
    answerWrites(answer);
    server.use(
      http.post(
        '*/api/backend/cash-sources/:id/deactivate/check',
        () => new HttpResponse(null, { status: 204 }),
      ),
    );
    const inRow = within(await rowOf(page));
    if (inRow.queryByRole('button', { name: action })) await pressInRow(page.rowName, action);
    else await chooseInRow(page.rowName, action);
    const dialog = await screen.findByRole('dialog');
    const reason = within(dialog).queryByLabelText('Lý do');
    if (reason) await userEvent.type(reason, 'Đổi ngân hàng');
    const send = action === 'Sửa' ? 'Lưu' : action;
    await press(reason ? 'Gửi' : send, dialog);
    expect(await within(dialog).findByText(said)).toBeInTheDocument();
  };
  const expectSettled = (): void => {
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  };

  it.each(Object.entries(LISTS))('%s: shows what the other person left', async (name, page) => {
    const { row, theirs, stopped } = page;
    // A voucher type is edited on a page of its own (US-08 E79): here its question is refused.
    const edit = name === 'loại chứng từ' ? 'Xóa' : 'Sửa';

    load(page, [row, { ...row, ...OTHER }]);
    await refusedOn(page, edit, () => refuse(EApiErrorCode.RecordChanged), CHANGED);
    load(page, [
      { ...row, ...theirs },
      { ...row, ...OTHER },
    ]);
    expect(within(await rowOf(page)).getByText(new RegExp(THEIRS))).toBeInTheDocument();
    expectSettled();

    load(page, [row, { ...row, ...OTHER }]);
    await refusedOn(page, edit, () => refuse(EApiErrorCode.RecordRemoved), REMOVED);
    load(page, [{ ...row, ...OTHER }]);
    expect(await screen.findByRole('row', { name: /KHAC/ })).toBeInTheDocument();
    expect(screen.queryByRole('row', { name: page.rowName })).not.toBeInTheDocument();
    expect(
      document.querySelector('[aria-selected="true"][role="row"], tr[aria-selected="true"]'),
    ).toBeNull();
    expectSettled();

    if (!stopped) return;
    const { status, label, action, code } = stopped;
    load(page, [row, { ...row, ...OTHER }]);
    await refusedOn(page, action, () => refuse(code, []), DONE_BY_SOMEONE_ELSE);
    load(page, [
      { ...row, status },
      { ...row, ...OTHER },
    ]);
    expect(within(await rowOf(page)).getByText(label)).toBeInTheDocument();
    expectSettled();
  });
});
