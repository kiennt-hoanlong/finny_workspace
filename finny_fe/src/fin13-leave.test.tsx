import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EJournalEntryAction,
  EJournalEntryCopyKind,
  EJournalEntryStatus,
  EPermissionAction,
} from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  ACCOUNTING_PATH,
  copyJournalEntryPath,
  JOURNAL_DRAFTS_PATH,
  journalEntryAmendPath,
  journalEntryEditPath,
  journalEntryPath,
  NEW_JOURNAL_ENTRY_PATH,
} from '@/features/journal';
import {
  amendedJournalEntryFixture,
  journalEntryDetailFixture,
  makeAccount,
  mindraFixture,
  postedJournalEntryFixture,
  press,
  refuseConsoleErrors,
  renderFin02App,
  savedJournalEntryFixture,
  server,
  settleHistory,
  stubModalDialogs,
  stubViewportWidth,
  uploadedJournalFileFixture,
} from '@/test-utils';

import { routes } from './router';

import type { IJournalEntryDetail } from '@finny/shared';

const LEAVE = 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?';
const DRAFT = journalEntryDetailFixture.id;
const COPY = copyJournalEntryPath(DRAFT, EJournalEntryCopyKind.Duplicate);

const { View, Create, Update, Delete, Post, AmendPosted } = EPermissionAction;
const CELLS = [View, Create, Update, Delete, Post, AmendPosted].map((action) =>
  composePermissionCode(EAuditModule.Fin13, action),
);
const ACCOUNTS = [
  makeAccount({ id: 'acc-6427', code: '6427', name: 'Chi phí', requiresDepartment: false }),
  makeAccount({ id: 'acc-1121', code: '1121', name: 'Tiền gửi', requiresExpenseItem: false }),
];

/** The entry of the handlers on the books, for "Sửa" of a posted one. */
const posted: IJournalEntryDetail = {
  ...journalEntryDetailFixture,
  status: EJournalEntryStatus.Posted,
  entryNumber: 'BT-2027-00002',
  documentNumber: 'PKT-2027-00002',
  allowedActions: [EJournalEntryAction.Amend, EJournalEntryAction.Cancel],
};

const servePosted = (): void => {
  server.use(http.get('*/journal-entries/:id', () => HttpResponse.json(posted)));
};

let writes: string[];
const recordWrite = ({ request }: { request: Request }): void => {
  const { pathname } = new URL(request.url);
  // Both ask, and save nothing.
  if (pathname.endsWith('/validate') || pathname.endsWith('/partner-terms')) return;
  if (request.method !== 'GET') writes.push(pathname);
};

/** The whole app at `route`, opened from the overview of "Kế toán". */
const openPage = (route: string) => {
  server.use(http.get('*/accounts', () => HttpResponse.json(ACCOUNTS)));
  const app = renderFin02App({
    routes,
    route,
    history: [ACCOUNTING_PATH],
    company: mindraFixture,
    permissions: CELLS,
  });
  const address = (): string => {
    const { pathname, search } = app.router.state.location;
    return `${pathname}${decodeURIComponent(search)}`;
  };
  const goBack = async (): Promise<void> => act(async () => app.router.navigate(-1));
  return { ...app, address, goBack };
};

const findDescription = async (): Promise<HTMLElement> =>
  screen.findByRole('textbox', { name: 'Diễn giải' });

const type = async (text: string): Promise<void> => userEvent.type(await findDescription(), text);

const typeReason = async (): Promise<void> =>
  userEvent.type(await screen.findByRole('textbox', { name: 'Lý do' }), 'Sai diễn giải');

const follow = async (name: string): Promise<void> =>
  userEvent.click(await screen.findByRole('link', { name }));

const answer = async (name: string): Promise<void> => {
  const question = await screen.findByRole('dialog', { name: LEAVE });
  await userEvent.click(within(question).getByRole('button', { name }));
  await waitFor(() => expect(question).not.toBeInTheDocument());
};

refuseConsoleErrors();

beforeEach(() => {
  stubModalDialogs();
  stubViewportWidth(1440);
  Element.prototype.scrollIntoView = vi.fn();
  writes = [];
  server.events.on('request:start', recordWrite);
});

afterEach(() => {
  server.events.removeListener('request:start', recordWrite);
  window.history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
});

describe('"Hủy" of the form of an entry (UC 4.2 bước 8, sửa nháp bước 2; UC 4.5 bước 4)', () => {
  it.each([
    ['a new entry', NEW_JOURNAL_ENTRY_PATH, JOURNAL_DRAFTS_PATH, undefined],
    ['a draft', journalEntryEditPath(DRAFT), journalEntryPath(DRAFT), undefined],
    ['a posted entry', journalEntryAmendPath(DRAFT), journalEntryPath(DRAFT), servePosted],
  ])('closes the form of %s at once while nothing is typed', async (_what, route, lands, serve) => {
    serve?.();
    const { address } = openPage(route);
    await findDescription();

    await follow('Hủy');

    await waitFor(() => expect(address()).toBe(lands));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it.each([
    ['a new entry', NEW_JOURNAL_ENTRY_PATH, JOURNAL_DRAFTS_PATH, undefined],
    ['a draft', journalEntryEditPath(DRAFT), journalEntryPath(DRAFT), undefined],
    ['a posted entry', journalEntryAmendPath(DRAFT), journalEntryPath(DRAFT), servePosted],
  ])('asks once %s is typed in, and saves nothing', async (_what, route, lands, serve) => {
    serve?.();
    const { address } = openPage(route);
    await type(' tháng 1');

    await follow('Hủy');
    await answer('Ở lại');
    expect(address()).toBe(route);
    expect(await findDescription()).toHaveDisplayValue(/tháng 1$/);

    await follow('Hủy');
    await answer('Vẫn rời đi');
    await waitFor(() => expect(address()).toBe(lands));
    expect(writes).toEqual([]);
  });

  it('asks about the reason of an amendment too, though the entry itself is as it was', async () => {
    servePosted();
    const { address } = openPage(journalEntryAmendPath(DRAFT));
    await typeReason();

    await follow('Hủy');

    await answer('Vẫn rời đi');
    await waitFor(() => expect(address()).toBe(journalEntryPath(DRAFT)));
  });

  it('asks while a file is still being uploaded', async () => {
    let finish = (): void => undefined;
    const finished = new Promise<void>((resolve) => {
      finish = resolve;
    });
    server.use(
      http.post('*/journal-entries/attachments/upload', async () => {
        await finished;
        return HttpResponse.json(uploadedJournalFileFixture, { status: 201 });
      }),
    );
    const { address } = openPage(NEW_JOURNAL_ENTRY_PATH);
    await findDescription();
    const box = screen.getByLabelText<HTMLInputElement>('Chọn tệp', { selector: 'input' });
    await userEvent.upload(box, new File(['%PDF'], 'hop-dong-thue.pdf'));

    await follow('Hủy');
    await answer('Vẫn rời đi');

    await waitFor(() => expect(address()).toBe(JOURNAL_DRAFTS_PATH));
    finish();
    await settleHistory();
  });

  it('is asked by the menu and by Back as well (FIN-01 mục 6 dòng 19 g)', async () => {
    const { address, goBack } = openPage(NEW_JOURNAL_ENTRY_PATH);
    await type('Thuê văn phòng');

    const menu = within(screen.getByRole('navigation', { name: 'Menu chính' }));
    await userEvent.click(menu.getByRole('link', { name: 'Tổng quan' }));
    await answer('Ở lại');
    await goBack();
    await answer('Ở lại');
    expect(await findDescription()).toHaveValue('Thuê văn phòng');

    await goBack();
    await answer('Vẫn rời đi');
    await waitFor(() => expect(address()).toBe(ACCOUNTING_PATH));
  });
});

const answerPosted = () =>
  HttpResponse.json({
    ...savedJournalEntryFixture,
    entry: postedJournalEntryFixture,
    postResult: { posted: true, code: null, issues: [] },
  });

/** The three saves that open the page of the entry: what is typed, the button, the answer, the toast. */
const SAVES = [
  {
    name: '"Lưu nháp" of a new entry',
    route: COPY,
    fill: async () => type(' bản sao'),
    save: 'Lưu nháp',
    write: { method: 'post', path: '*/journal-entries' } as const,
    respond: () => HttpResponse.json(savedJournalEntryFixture, { status: 201 }),
    says: 'Đã thêm bút toán nháp',
  },
  {
    name: '"Lưu và ghi sổ" of a draft',
    route: journalEntryEditPath(DRAFT),
    fill: async () => type(' lần 2'),
    save: 'Lưu và ghi sổ',
    write: { method: 'put', path: '*/journal-entries/:id' } as const,
    respond: answerPosted,
    says: `Đã ghi sổ bút toán ${postedJournalEntryFixture.entryNumber}`,
  },
  {
    name: '"Lưu" of a posted entry',
    route: journalEntryAmendPath(DRAFT),
    serve: servePosted,
    fill: async () => {
      await type(' đúng hợp đồng');
      await typeReason();
    },
    save: 'Lưu',
    write: { method: 'post', path: '*/journal-entries/:id/amend' } as const,
    respond: () =>
      HttpResponse.json({
        ...amendedJournalEntryFixture,
        entry: { ...posted, needsMisaReexport: false },
      }),
    says: 'Đã sửa bút toán BT-2027-00002',
  },
];

/** Fills in the form, presses its button and waits until the save is sent; `finish` answers it. */
const saveSlowly = async ({ route, serve, fill, save, write, respond }: (typeof SAVES)[number]) => {
  let finish = (): void => undefined;
  const finished = new Promise<void>((resolve) => {
    finish = resolve;
  });
  serve?.();
  const app = openPage(route);
  server.use(
    http[write.method](write.path, async () => {
      await finished;
      return respond();
    }),
  );
  await fill();
  await press(save);
  await waitFor(() => expect(writes).toHaveLength(1));
  return {
    ...app,
    finish: async (): Promise<void> => {
      finish();
      await settleHistory();
    },
  };
};

describe.each(SAVES)('$name', (row) => {
  it('opens the entry and is never held back', async () => {
    const { router, address, finish } = await saveSlowly(row);
    const states: string[] = [];
    router.subscribe(({ blockers }) => blockers.forEach(({ state }) => states.push(state)));

    await finish();

    expect(await screen.findByText(row.says)).toBeInTheDocument();
    await waitFor(() => expect(address()).toBe(journalEntryPath(DRAFT)));
    expect(states).not.toContain('blocked');
    expect(screen.queryByRole('dialog', { name: LEAVE })).not.toBeInTheDocument();
  });

  it('done after the form was left is said, and opens nothing', async () => {
    const { address, goBack, finish } = await saveSlowly(row);
    await goBack();
    await answer('Vẫn rời đi');
    await waitFor(() => expect(address()).toBe(ACCOUNTING_PATH));

    await finish();

    expect(await screen.findByText(row.says)).toBeInTheDocument();
    expect(address()).toBe(ACCOUNTING_PATH);
  });

  it('done while the question is open closes it, and the user goes where they were going', async () => {
    const { address, goBack, finish } = await saveSlowly(row);
    await goBack();
    expect(await screen.findByRole('dialog', { name: LEAVE })).toBeInTheDocument();

    await finish();

    await waitFor(() => expect(address()).toBe(ACCOUNTING_PATH));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText(row.says)).toBeInTheDocument();
  });
});

describe('"Xóa" of a draft opened from the list of drafts (UC 4.2, xóa nháp bước 3)', () => {
  const LIST = `${JOURNAL_DRAFTS_PATH}?year=2027&q=thuê`;

  it.each([
    ['at once', async () => undefined],
    [
      'after "Sửa" and "Hủy"',
      async () => {
        await follow('Sửa');
        await findDescription();
        await follow('Hủy');
      },
    ],
    [
      'after "Ghi sổ" was refused',
      async () => {
        server.use(
          http.post('*/journal-entries/:id/post', () =>
            HttpResponse.json(
              { code: EApiErrorCode.JournalEntryPostBlocked, details: [] },
              { status: 422 },
            ),
          ),
        );
        await userEvent.click(await screen.findByRole('button', { name: 'Ghi sổ' }));
        await waitFor(() => expect(writes).toHaveLength(1));
      },
    ],
  ])('leads back to the list with its filters, %s', async (_when, meanwhile) => {
    const { address } = openPage(LIST);
    await follow('28/01/2027');
    await meanwhile();

    await userEvent.click(await screen.findByRole('button', { name: 'Xóa' }));
    await press('Xóa', await screen.findByRole('dialog', { name: 'Xóa bút toán nháp này?' }));

    expect(await screen.findByText('Đã xóa bút toán nháp')).toBeInTheDocument();
    await waitFor(() => expect(address()).toBe(LIST));
  });
});
