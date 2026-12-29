import {
  EApiErrorCode,
  EAuditObjectType,
  ECashSourceStatus,
  ECatalogStatus,
  EEntryLineRole,
} from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  FIN02_REGULATION,
  makeCashSource,
  makeCurrency,
  makeDefaultAccount,
  renderFin02App,
  serveFin02,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { routes } from '../router';

const READ_AT = '2027-01-12T03:05:00.000Z';
/** 11:00 on 12/01/2027 in Vietnam. */
const SAVED_AT = '2027-01-12T04:00:00.000Z';
const WHO = ['Trần Thị B', 'CHIEF_ACCOUNTANT', SAVED_AT];
const BY_WHOM = 'Trần Thị B, Kế toán trưởng,';
const AT = 'lúc 11:00 12/01/2027. Hãy tải lại trang';
const DONE_BY_SOMEONE_ELSE = 'Việc này vừa được người khác làm. Hãy tải lại trang';

type TPress = 'Sửa' | 'Ngừng dùng' | 'Dùng lại' | 'Xóa';

interface IScreen {
  route: string;
  /** Its reads and writes, after `/api/backend`. */
  list: string;
  /** The row as the list reads it, stopped or not. */
  makeRow: (isStopped: boolean) => object;
  rowName: RegExp;
  /** What a refusal names it by, and the words for that. */
  mentions: [string, string, string];
  name: string;
  /** The box "Sửa" is typed in; none when a save as it is reaches the backend. */
  box: string | null;
  statusRefusal: EApiErrorCode | null;
  presses: TPress[];
}

const SCREENS: Record<string, IScreen> = {
  'R140 to R144 Loại tiền': {
    route: '/catalogs/currencies',
    list: '/currencies',
    makeRow: (isStopped) =>
      makeCurrency({
        code: 'USD',
        name: 'Đô la Mỹ',
        decimals: 2,
        isBase: false,
        isUsed: false,
        status: isStopped ? ECatalogStatus.Inactive : ECatalogStatus.Active,
      }),
    rowName: /^USD /,
    mentions: [EAuditObjectType.Currency, 'USD', ''],
    name: 'Loại tiền USD',
    box: 'Tên loại tiền',
    statusRefusal: EApiErrorCode.CurrencyStatusChanged,
    presses: ['Sửa', 'Ngừng dùng', 'Dùng lại', 'Xóa'],
  },
  'R73 to R76 Tài khoản ngầm định': {
    route: '/catalogs/default-accounts',
    list: '/default-accounts',
    makeRow: (isStopped) =>
      makeDefaultAccount({
        status: isStopped ? ECatalogStatus.Inactive : ECatalogStatus.Active,
      }),
    rowName: /Phiếu chi/,
    mentions: [EAuditObjectType.DefaultAccount, 'PC', EEntryLineRole.Cash],
    name: 'Tài khoản ngầm định của PC, dòng Tiền',
    box: null,
    statusRefusal: EApiErrorCode.DefaultAccountStatusChanged,
    presses: ['Sửa', 'Ngừng dùng', 'Dùng lại'],
  },
  'R114 to R117 Quy chế': {
    route: '/catalogs/accounting-policies',
    list: '/accounting-regulations',
    makeRow: () => FIN02_REGULATION,
    rowName: /01\/2027\/QC-HL/,
    mentions: [EAuditObjectType.AccountingRegulation, '01/2027/QC-HL', ''],
    name: 'Quy chế 01/2027/QC-HL',
    box: 'Nội dung',
    statusRefusal: null,
    presses: ['Sửa', 'Xóa'],
  },
  'R146 to R150 Nguồn tiền': {
    route: '/catalogs/cash-sources?status=all',
    list: '/cash-sources',
    makeRow: (isStopped) =>
      makeCashSource({
        status: isStopped ? ECashSourceStatus.Inactive : ECashSourceStatus.Active,
      }),
    rowName: /^VCB-HL /,
    mentions: [EAuditObjectType.CashSource, 'VCB-HL', ''],
    name: 'Nguồn tiền VCB-HL',
    box: 'Tên nguồn tiền',
    statusRefusal: EApiErrorCode.CashSourceStatusChanged,
    presses: ['Sửa', 'Ngừng dùng', 'Dùng lại', 'Xóa'],
  },
};

const CASES = Object.entries(SCREENS).flatMap(([id, page]) =>
  page.presses.map((press): [string, TPress, IScreen] => [id, press, page]),
);

/** The list of a screen over a backend that refuses every write with `refusal`. */
const openList = async (
  { route, list, makeRow, rowName }: IScreen,
  isStopped: boolean,
  refusal: { code: EApiErrorCode; mentions: string[] },
) => {
  const db = { row: { ...makeRow(isStopped), updatedAt: READ_AT } };
  const versions: unknown[] = [];
  serveFin02();
  server.use(
    http.get(`*/api/backend${list}`, () => HttpResponse.json([db.row])),
    http.post(
      '*/api/backend/cash-sources/:id/deactivate/check',
      () => new HttpResponse(null, { status: 204 }),
    ),
    http.all('*/api/backend/*', async ({ request }) => {
      if (request.method === 'GET') return undefined;
      const { expectedUpdatedAt } =
        request.method === 'DELETE'
          ? Object.fromEntries(new URL(request.url).searchParams)
          : ((await request.json()) as { expectedUpdatedAt?: string });
      versions.push(expectedUpdatedAt);
      return HttpResponse.json({ ...refusal, message: 'refused' }, { status: 409 });
    }),
  );
  const { queryClient } = renderFin02App({ routes, route });
  const row = await screen.findByRole('row', { name: rowName });
  return {
    row,
    versions,
    /** The list behind the dialog reads what another session saved, as on coming back to the tab. */
    readAgain: async () => {
      db.row = { ...db.row, updatedAt: SAVED_AT };
      await act(async () => queryClient.invalidateQueries());
    },
  };
};

const clickIn = async (inside: HTMLElement, name: string): Promise<void> =>
  userEvent.click(within(inside).getByRole('button', { name }));

/** Presses a button of the row, there or in its menu. */
const pressOn = async (row: HTMLElement, name: string): Promise<void> => {
  if (!within(row).queryByRole('button', { name })) {
    await userEvent.click(within(row).getByRole('button', { name: /^Thao tác khác của / }));
    await userEvent.click(await screen.findByRole('menuitem', { name }));
    return;
  }
  await clickIn(row, name);
};

/** Whether "Dùng lại" asks nothing here: only a cash source waits for the CEO. */
const isAtOnce = (press: TPress, { list }: IScreen): boolean =>
  press === 'Dùng lại' && list !== '/cash-sources';

/** Goes on in the dialog the press opened, up to the write. */
const confirm = async (press: TPress, { box, list }: IScreen): Promise<void> => {
  const dialog = await screen.findByRole('dialog');
  if (press === 'Sửa') {
    if (box) await userEvent.type(within(dialog).getByLabelText(box), ' mới');
    await clickIn(dialog, 'Lưu');
    return;
  }
  if (list === '/cash-sources' && press !== 'Xóa') {
    await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Đổi ngân hàng');
    await clickIn(dialog, 'Gửi');
    return;
  }
  await clickIn(dialog, press);
};

describe('a catalogue record saved since it was read (FIN-01 mục 6 dòng 7, 12)', () => {
  beforeEach(() => {
    stubModalDialogs();
    Element.prototype.scrollIntoView = vi.fn();
  });

  it.each(CASES)(
    '%s, %s: sends the version the press was made on, and names who saved it since',
    async (_id, press, page) => {
      const { row, versions, readAgain } = await openList(page, press === 'Dùng lại', {
        code: EApiErrorCode.RecordChanged,
        mentions: [...page.mentions, ...WHO],
      });
      await pressOn(row, press);
      if (!isAtOnce(press, page)) {
        await screen.findByRole('dialog');
        await readAgain();
        await confirm(press, page);
      }

      expect(
        await screen.findByText(`${page.name} đã được ${BY_WHOM} đổi ${AT} để xem bản mới nhất`),
      ).toBeInTheDocument();
      expect(versions).toEqual([READ_AT]);
    },
  );

  it.each(Object.entries(SCREENS))(
    '%s: tells of a record deleted, and of the caller changing it in another tab',
    async (_id, page) => {
      const removed = await openList(page, false, {
        code: EApiErrorCode.RecordRemoved,
        mentions: [...page.mentions, ...WHO],
      });
      await pressOn(removed.row, 'Sửa');
      await confirm('Sửa', page);
      expect(
        await screen.findByText(`${page.name} đã được ${BY_WHOM} xóa ${AT}`),
      ).toBeInTheDocument();

      server.use(
        http.patch('*/api/backend/*', () =>
          HttpResponse.json(
            {
              code: EApiErrorCode.RecordChangedByYou,
              mentions: [...page.mentions, SAVED_AT],
              message: 'refused',
            },
            { status: 409 },
          ),
        ),
      );
      await clickIn(screen.getByRole('dialog'), 'Lưu');
      const inSentence = page.name.charAt(0).toLowerCase() + page.name.slice(1);
      expect(
        await screen.findByText(
          `Bạn vừa đổi ${inSentence} ở thẻ trình duyệt khác ${AT} để xem bản mới nhất`,
        ),
      ).toBeInTheDocument();
    },
  );

  it.each(CASES.filter(([, press]) => press === 'Ngừng dùng' || press === 'Dùng lại'))(
    '%s, %s: already done by someone else (MSG-CHUNG-04)',
    async (_id, press, page) => {
      if (!page.statusRefusal) throw new Error('no status');
      const { row } = await openList(page, press === 'Dùng lại', {
        code: page.statusRefusal,
        mentions: [],
      });
      await pressOn(row, press);
      if (!isAtOnce(press, page)) await confirm(press, page);

      expect(await screen.findByText(DONE_BY_SOMEONE_ELSE)).toBeInTheDocument();
    },
  );
});

describe('a save of a cash source sent again after no answer (H129, H130)', () => {
  beforeEach(() => stubModalDialogs());

  it.each([
    ['Sửa', '/cash-sources', 'Tệp xác nhận mở tài khoản (nên có)', 'Lưu', 'confirmationFileId'],
    ['Ngừng dùng', '/approvals', 'Tệp căn cứ', 'Gửi', 'evidenceFileIds'],
  ])('%s stores its file once, and names it the same', async (press, store, label, send, field) => {
    const page = SCREENS['R146 to R150 Nguồn tiền'];
    if (!page) throw new Error('no screen');
    const { row } = await openList(
      { ...page, makeRow: () => makeCashSource({ confirmationFile: null, isMissingFile: true }) },
      false,
      { code: EApiErrorCode.Internal, mentions: [] },
    );
    const sent: unknown[] = [];
    let uploads = 0;
    const answer = async ({ request }: { request: Request }) => {
      sent.push(((await request.json()) as Record<string, unknown>)[field]);
      return HttpResponse.json({ message: 'no answer' }, { status: 504 });
    };
    server.use(
      http.patch('*/api/backend/cash-sources/:id', answer),
      http.post('*/api/backend/cash-sources/:id/deactivate', answer),
      http.post(`*/api/backend${store}/attachments/upload`, () => {
        uploads += 1;
        return HttpResponse.json(
          { storedFileId: `f-${uploads}`, fileName: 'a.pdf', byteSize: 3, duplicateOf: null },
          { status: 201 },
        );
      }),
    );
    await pressOn(row, press);
    const dialog = await screen.findByRole('dialog');
    if (send === 'Gửi') await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Đóng');
    await userEvent.upload(within(dialog).getByLabelText(label), new File(['pdf'], 'a.pdf'));
    await clickIn(dialog, send);
    await waitFor(() => expect(sent).toHaveLength(1));
    await waitFor(() => expect(within(dialog).getByRole('button', { name: send })).toBeEnabled());
    await clickIn(dialog, send);

    await waitFor(() => expect(sent).toHaveLength(2));
    expect(sent[1]).toEqual(sent[0]);
    expect(uploads).toBe(1);
  });
});
