import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EEntryImportMarkCode,
  EEntryImportStatus,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EPermissionAction,
} from '@finny/shared';
import { focusManager } from '@tanstack/react-query';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import { ENTRY_IMPORT_ROUTE } from '@/features/journal';
import {
  composePostedEntryImport,
  entryImportDraftDetailFixture,
  entryImportIssueFixture,
  mindraFixture,
  renderWithProviders,
  server,
  sessionUserFixture,
  signInWith,
} from '@/test-utils';

import { EntryImportPage } from './entry-import-page';

import type {
  IEntryImportDetail,
  IEntryImportIssue,
  IPostedEntryImport,
  IWorkingCompany,
} from '@finny/shared';

const { View, Create, Post, AmendPosted } = EPermissionAction;

const POST_PATH = '*/entry-imports/:id/post';
const IMPORT_PATH = '*/entry-imports/:id';
const ISSUES_PATH = '*/entry-imports/:id/issues';
const LIST = '/ledger/entry-imports';
const TIMED_OUT = 504;

const draft = entryImportDraftDetailFixture;
const posted = composePostedEntryImport(draft);

const cells = (...actions: EPermissionAction[]) =>
  actions.map((action) => composePermissionCode(EAuditModule.Fin13, action));

/** The page of an import, once it is read, for who holds `actions` of FIN-13. */
const renderImport = async (
  actions: EPermissionAction[] = [View, Post],
  id = draft.id,
  company: IWorkingCompany = mindraFixture,
) => {
  signInWith(cells(...actions), company);
  const view = renderWithProviders(
    <Routes>
      <Route element={<EntryImportPage />} path={ENTRY_IMPORT_ROUTE} />
      <Route element={null} path="*" />
    </Routes>,
    { locale: 'vi', route: `${LIST}/${id}` },
  );
  await screen.findByRole('heading', { level: 1 });
  return view;
};

/** What can be done to the import, from the end of its title row. */
const listButtons = (): (string | null)[] => {
  const header = screen.getByRole('heading', { level: 1 }).parentElement as HTMLElement;
  return within(header)
    .queryAllByRole('button')
    .map((button) => button.textContent);
};

const openDialog = async (): Promise<HTMLElement> => {
  await userEvent.click(screen.getByRole('button', { name: 'Ghi sổ lần nhập' }));
  return screen.findByRole('dialog');
};

const confirm = async (dialog: HTMLElement): Promise<void> =>
  userEvent.click(within(dialog).getByRole('button', { name: 'Ghi sổ' }));

/** Opens the dialog of "Ghi sổ lần nhập" and says yes. */
const postImport = async (): Promise<HTMLElement> => {
  const dialog = await openDialog();
  await confirm(dialog);
  return dialog;
};

const composeIssues = (issues: IEntryImportIssue[], page = 1) => ({
  items: issues.slice((page - 1) * 50, page * 50),
  meta: { page, limit: 50, total: issues.length, totalPages: Math.ceil(issues.length / 50) },
});

interface IServedPosting {
  answer: { status: number; body: object };
  /** How the import reads from then on. */
  after?: Partial<IEntryImportDetail>;
  issues?: IEntryImportIssue[];
}

/** "Ghi sổ lần nhập" gets `answer`; gives what it was sent with. */
const servePosting = ({ answer, after = {}, issues = [] }: IServedPosting): unknown[] => {
  const bodies: unknown[] = [];
  server.use(
    http.post(POST_PATH, async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json(answer.body, { status: answer.status });
    }),
    http.get(IMPORT_PATH, () =>
      HttpResponse.json(bodies.length > 0 ? { ...draft, ...after } : draft),
    ),
    http.get(ISSUES_PATH, () => HttpResponse.json(composeIssues(issues))),
  );
  return bodies;
};

/** One of the two drafts goes to the books, the other lacks its department. */
const partlyPosted: IPostedEntryImport = {
  entryImport: {
    ...posted.entryImport,
    status: EEntryImportStatus.PartlyPosted,
    draftCount: 1,
    postedCount: 1,
  },
  posting: {
    postedCount: 1,
    entryNumbers: [{ first: 'BT-2025-00004', last: 'BT-2025-00004' }],
  },
};

const rowsOf = (card: HTMLElement): (string | null)[] =>
  within(card)
    .getAllByRole('row')
    .map((row) => row.textContent);

describe('EntryImportPage actions', () => {
  afterEach(() => {
    focusManager.setFocused(undefined);
  });

  it('posts every draft as design 4.17 bước 5 to 7 draw it, then shows the list', async () => {
    const bodies = servePosting({
      answer: { status: 200, body: posted },
      after: posted.entryImport,
    });
    const { router } = await renderImport();

    const dialog = await openDialog();
    expect(dialog).toHaveAccessibleName('Ghi sổ 2 bút toán nhập bù của Mindra?');
    expect(within(dialog).getByRole('button', { name: 'Không' })).toBeInTheDocument();
    await confirm(dialog);

    expect(await screen.findByText('Đã ghi sổ 2 bút toán nhập bù của Mindra')).toBeInTheDocument();
    expect(screen.getByText('từ BT-2025-00004 đến BT-2025-00005')).toBeInTheDocument();
    expect(bodies).toEqual([{ version: 1, draftCount: 2, takenInCount: 0 }]);
    await waitFor(() => expect(router.state.location.pathname).toBe(LIST));
  });

  it('names the numbers of each year, and one alone by itself (UC 4.17 bước 7, d10 b)', async () => {
    const entryNumbers = [
      { first: 'BT-2025-00009', last: 'BT-2025-00009' },
      { first: 'BT-2026-00001', last: 'BT-2026-00040' },
    ];
    const body = { ...posted, posting: { postedCount: 41, entryNumbers } };
    servePosting({ answer: { status: 200, body }, after: posted.entryImport });
    await renderImport();

    await postImport();

    expect(await screen.findByText('Đã ghi sổ 41 bút toán nhập bù của Mindra')).toBeInTheDocument();
    expect(
      screen.getByText('số BT-2025-00009, từ BT-2026-00001 đến BT-2026-00040'),
    ).toBeInTheDocument();
  });

  it('stays on the page when drafts are left, with what keeps each (UC 4.17, 5a; Figma 1680:310882)', async () => {
    servePosting({
      answer: { status: 200, body: partlyPosted },
      after: partlyPosted.entryImport,
      issues: [entryImportIssueFixture],
    });
    const { router } = await renderImport();

    await postImport();

    const notice = await screen.findByRole('status');
    expect(notice).toHaveTextContent('Đã ghi sổ 1 bút toán nhập bù của Mindra, số BT-2025-00004');
    expect(notice).toHaveTextContent(
      'Còn 1 bút toán chưa ghi sổ, đang giữ Nháp. Hãy bổ sung theo lỗi của bút toán đó rồi ghi sổ tiếp',
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`${LIST}/${draft.id}`);

    const card = screen.getByRole('region', { name: 'Lỗi khi ghi sổ' });
    expect(card).toHaveTextContent('1 lỗi');
    expect(rowsOf(card)).toEqual([
      'Bút toánDòng của tệpLỗi',
      'Nháp · PC000034Chứng từ PC00003 (dòng 4 của tệp): tài khoản 6427 bắt buộc có phòng ban. Hãy chọn phòng ban',
    ]);
    expect(within(card).getByRole('link', { name: 'Nháp · PC00003' })).toHaveAttribute(
      'href',
      '/ledger/entries/je-ei-2025-08-3',
    );
    // What is left can be posted.
    expect(listButtons()).toEqual(['Ghi sổ lần nhập']);
  });

  it('says that each of several drafts left has its own error', async () => {
    const entryImport = { ...partlyPosted.entryImport, entryCount: 3, draftCount: 2 };
    servePosting({
      answer: { status: 200, body: { ...partlyPosted, entryImport } },
      after: entryImport,
      issues: [entryImportIssueFixture],
    });
    await renderImport();

    await postImport();

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Còn 2 bút toán chưa ghi sổ, đang giữ Nháp. Hãy bổ sung theo lỗi của từng bút toán rồi ghi sổ tiếp',
    );
  });

  it('says so when none of the drafts could be posted (UC 4.17, 5a)', async () => {
    const { id, fileName } = draft;
    servePosting({
      answer: {
        status: 200,
        body: { entryImport: { ...posted.entryImport, ...draft, id, fileName }, posting: null },
      },
      issues: [entryImportIssueFixture],
    });
    const { router } = await renderImport();
    // Nothing was tried yet.
    expect(
      await screen.findByRole('region', { name: 'Dòng cần bổ sung trước khi ghi sổ' }),
    ).toBeInTheDocument();

    await postImport();

    const notice = await screen.findByRole('alert');
    expect(notice).toHaveTextContent('Chưa ghi sổ được bút toán nào của lần nhập');
    expect(notice).toHaveTextContent('Hãy bổ sung theo các lỗi ở danh sách rồi ghi sổ tiếp');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Lỗi khi ghi sổ' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`${LIST}/${draft.id}`);
  });

  it.each([
    [
      'the company names no chief accountant',
      { status: 409, body: { code: EApiErrorCode.ChiefAccountantMissing } },
      'Mindra chưa khai báo kế toán trưởng. Hãy nhờ quản trị viên tại Hoàn Long khai báo ở màn hình Khai báo pháp nhân rồi ghi sổ',
    ],
    [
      'it failed on the way, and all of it was undone (UC 4.17, 7b)',
      { status: 500, body: { code: 'INTERNAL_ERROR', message: 'boom' } },
      'Ghi sổ lần nhập không thành công, dữ liệu chưa thay đổi. Hãy thử lại',
    ],
  ])('says in the dialog why nothing was posted when %s', async (_case, answer, text) => {
    servePosting({ answer });
    await renderImport();

    const dialog = await postImport();

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(text);
    expect(within(dialog).getByRole('button', { name: 'Ghi sổ' })).toBeEnabled();
  });

  it('asks about the drafts it had when the dialog opened (d10 a), and says that it changed (5c)', async () => {
    let isChanged = false;
    const bodies: unknown[] = [];
    server.use(
      http.post(POST_PATH, async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json({ code: EApiErrorCode.EntryImportStale }, { status: 409 });
      }),
      http.get(IMPORT_PATH, () =>
        HttpResponse.json(isChanged ? { ...draft, ...partlyPosted.entryImport } : draft),
      ),
    );
    await renderImport();
    const dialog = await openDialog();

    // Somebody posted one of the drafts on its own page, and the import was read again since.
    isChanged = true;
    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    expect(
      await screen.findByText('Đã ghi sổ 1 bút toán, còn 1 bút toán Nháp'),
    ).toBeInTheDocument();
    expect(dialog).toHaveAccessibleName('Ghi sổ 2 bút toán nhập bù của Mindra?');
    await confirm(dialog);

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Việc này vừa được người khác làm. Hãy tải lại trang',
    );
    expect(bodies).toEqual([{ version: 1, draftCount: 2, takenInCount: 0 }]);
  });

  it('says who deleted the import meanwhile, and leaves it on screen (UC 4.17, 5c)', async () => {
    let isDeleted = false;
    server.use(
      http.post(POST_PATH, () => {
        isDeleted = true;
        const mentions = [
          draft.fileName,
          'Lê Minh Châu',
          'CHIEF_ACCOUNTANT',
          '2027-01-12T03:05:00.000Z',
        ];
        return HttpResponse.json(
          { code: EApiErrorCode.EntryImportRemoved, mentions },
          { status: 409 },
        );
      }),
      http.get(IMPORT_PATH, () =>
        isDeleted
          ? HttpResponse.json({ code: EApiErrorCode.EntryImportNotFound }, { status: 404 })
          : HttpResponse.json(draft),
      ),
    );
    await renderImport();

    const dialog = await postImport();

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Lần nhập tệp so-nhat-ky-chung-07-2025.xlsx đã được Lê Minh Châu, Kế toán trưởng, xóa lúc 10:05 12/01/2027. Hãy tải lại trang',
    );
    expect(
      screen.getByRole('heading', { level: 1, name: `${draft.fileName} — bút toán Nháp` }),
    ).toBeInTheDocument();
  });

  describe('when the page is left while it waits', () => {
    /** The answer comes once the page is not there any more. */
    const postAndLeave = async (status: number, body: object): Promise<void> => {
      let release = (): void => undefined;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      server.use(
        http.post(POST_PATH, async () => {
          await gate;
          return HttpResponse.json(body, { status });
        }),
      );
      const { router } = await renderImport();
      await postImport();
      await act(async () => router.navigate(LIST));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      release();
    };

    it('tells what was posted and what is left (bước 7)', async () => {
      await postAndLeave(200, partlyPosted);

      expect(
        await screen.findByText('Đã ghi sổ 1 bút toán nhập bù của Mindra, số BT-2025-00004'),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          'Còn 1 bút toán chưa ghi sổ, đang giữ Nháp. Hãy bổ sung theo lỗi của bút toán đó rồi ghi sổ tiếp',
        ),
      ).toBeInTheDocument();
    });

    it('tells that no draft could be posted (5a)', async () => {
      await postAndLeave(200, { entryImport: draft, posting: null });

      expect(
        await screen.findByText('Chưa ghi sổ được bút toán nào của lần nhập'),
      ).toBeInTheDocument();
      expect(
        screen.getByText('Hãy bổ sung theo các lỗi ở danh sách rồi ghi sổ tiếp'),
      ).toBeInTheDocument();
    });

    it('tells that it was refused (5c)', async () => {
      await postAndLeave(409, { code: EApiErrorCode.EntryImportStale });

      expect(
        await screen.findByText('Việc này vừa được người khác làm. Hãy tải lại trang'),
      ).toBeInTheDocument();
    });
  });

  describe('when no answer comes in time (d10 i)', () => {
    const noAnswer = {
      status: TIMED_OUT,
      body: { code: EApiErrorCode.UpstreamUnavailable },
    };
    const { id, name } = sessionUserFixture;
    const { lastPosting, ...after } = { ...posted.entryImport, lastPosting: posted.posting };

    it('reads from the import what was posted, and does not send it again', async () => {
      const bodies = servePosting({
        answer: noAnswer,
        after: { ...after, lastPosting, lastPostedBy: { id, name } },
      });
      const { router } = await renderImport();

      await postImport();

      expect(
        await screen.findByText('Đã ghi sổ 2 bút toán nhập bù của Mindra'),
      ).toBeInTheDocument();
      expect(screen.getByText('từ BT-2025-00004 đến BT-2025-00005')).toBeInTheDocument();
      await waitFor(() => expect(router.state.location.pathname).toBe(LIST));
      expect(bodies).toHaveLength(1);
    });

    it.each([
      ['nothing was posted', {}],
      ['somebody else posted it', { ...after, lastPosting, lastPostedBy: { id: 'u-2', name } }],
    ])('says that it may have been done when %s', async (_case, found) => {
      const bodies = servePosting({ answer: noAnswer, after: found });
      const { router } = await renderImport();

      const dialog = await postImport();

      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        'Máy chủ phản hồi quá lâu. Thao tác có thể đã được thực hiện: hãy kiểm tra lại trước khi thử lần nữa.',
      );
      expect(router.state.location.pathname).toBe(`${LIST}/${draft.id}`);
      expect(bodies).toHaveLength(1);
    });

    it('reads the import once more when the dialog closes, by when a large file is done', async () => {
      servePosting({ answer: noAnswer, after: {} });
      await renderImport();
      const dialog = await postImport();
      await within(dialog).findByRole('alert');
      server.use(
        http.get(IMPORT_PATH, () => HttpResponse.json({ ...draft, ...after, lastPosting })),
      );

      await userEvent.click(within(dialog).getByRole('button', { name: 'Không' }));

      await waitFor(() =>
        expect(screen.queryByRole('button', { name: 'Ghi sổ lần nhập' })).not.toBeInTheDocument(),
      );
    });
  });

  it.each<{
    who: string;
    actions: EPermissionAction[];
    id?: string;
    isActive?: boolean;
    buttons: string[];
  }>([
    { who: 'only views the books', actions: [View], buttons: [] },
    { who: 'takes files in', actions: [View, Create], buttons: ['Xóa lần nhập'] },
    { who: 'posts', actions: [View, Post], buttons: ['Ghi sổ lần nhập'] },
    { who: 'only corrects what is posted', actions: [View, AmendPosted], buttons: [] },
    {
      who: 'may do it all, of an import with nothing posted',
      actions: [View, Create, Post, AmendPosted],
      buttons: ['Xóa lần nhập', 'Ghi sổ lần nhập'],
    },
    {
      who: 'may do it all, of an import posted in part',
      actions: [View, Create, Post, AmendPosted],
      id: 'ei-2025-08',
      buttons: ['Hủy lần nhập', 'Ghi sổ lần nhập'],
    },
    {
      who: 'may do it all, of an import posted whole',
      actions: [View, Create, Post, AmendPosted],
      id: 'ei-2025-10',
      buttons: ['Hủy lần nhập'],
    },
    {
      who: 'may do it all, of an import cancelled',
      actions: [View, Create, Post, AmendPosted],
      id: 'ei-2025-11',
      buttons: [],
    },
    {
      who: 'may do it all, at a company not in use',
      actions: [View, Create, Post, AmendPosted],
      isActive: false,
      buttons: [],
    },
  ])('offers its buttons to who $who (1a, Quy tắc)', async (each) => {
    const { actions, id, isActive = true, buttons } = each;
    await renderImport(actions, id, { ...mindraFixture, isActive });

    expect(listButtons()).toEqual(buttons);
  });

  it('is only deleted once it has no draft left and nothing of it was posted', async () => {
    server.use(
      http.get(IMPORT_PATH, () => HttpResponse.json({ ...draft, entryCount: 0, draftCount: 0 })),
    );
    await renderImport([View, Create, Post, AmendPosted]);

    expect(listButtons()).toEqual(['Xóa lần nhập']);
  });

  describe('what the drafts still lack', () => {
    const issue = (over: Partial<IEntryImportIssue>): IEntryImportIssue => ({
      ...entryImportIssueFixture,
      ...over,
    });
    const { Warning: severity } = EJournalIssueSeverity;

    it('is listed before anything is posted, by document and by row of the file (5a, d10)', async () => {
      const partyMark = {
        code: EJournalIssueCode.ImportMarkStanding,
        severity,
        lineNo: 2,
        field: 'partnerId',
        params: { mark: EEntryImportMarkCode.PartyUnusable, partyCode: 'DT00999' },
      };
      const issues = [
        issue({
          entryId: 'je-1',
          documentNumber: 'PC00001',
          rowNo: 2,
          issue: {
            code: EJournalIssueCode.PeriodNotOpen,
            severity,
            params: { period: '2025-07' },
          },
        }),
        issue({
          entryId: 'je-2',
          documentNumber: null,
          rowNo: 4,
          issue: { code: EJournalIssueCode.DocumentInfoMissing, severity },
        }),
        issue({ entryId: 'je-3', documentNumber: 'PC00004', rowNo: 5, issue: partyMark }),
        issue({
          entryId: 'je-3',
          documentNumber: 'PC00004',
          rowNo: 9,
          fileName: 'so-nhat-ky-chung-08-2025.xlsx',
          issue: { ...partyMark, lineNo: 4 },
        }),
      ];
      server.use(http.get(ISSUES_PATH, () => HttpResponse.json(composeIssues(issues))));
      await renderImport([View]);

      const card = await screen.findByRole('region', { name: 'Dòng cần bổ sung trước khi ghi sổ' });
      expect(card).toHaveTextContent('4 chỗ');
      const advice =
        'mã đối tượng DT00999 không dùng được ở Mindra. Hãy thêm đối tác ở FIN-03, hoặc nhờ người giữ vai trò Nhân sự thêm hồ sơ nhân viên, hoặc chọn mã khác';
      expect(rowsOf(card)).toEqual([
        'Bút toánDòng của tệpCần bổ sung',
        'Nháp · PC000012Chứng từ PC00001 (dòng 2 của tệp): kỳ 07/2025 đã khóa. Hãy nhờ Kế toán trưởng mở lại kỳ rồi ghi sổ tiếp',
        'Nháp · Chưa có số4Dòng 4 của tệp: bút toán chưa có đủ loại chứng từ, số chứng từ và ngày chứng từ. Hãy nhập đủ rồi ghi sổ',
        `Nháp · PC000045Chứng từ PC00004 (dòng 5 của tệp): ${advice}`,
        `Nháp · PC000049Chứng từ PC00004 (dòng 9 của tệp so-nhat-ky-chung-08-2025.xlsx): ${advice}`,
      ]);
    });

    it('does not put the number of a line of the entry beside the row of the file', async () => {
      const amount = issue({
        documentNumber: 'PC00001',
        rowNo: 2,
        issue: { code: EJournalIssueCode.LineAmountInvalid, severity, lineNo: 3 },
      });
      server.use(http.get(ISSUES_PATH, () => HttpResponse.json(composeIssues([amount]))));
      await renderImport([View]);

      const card = await screen.findByRole('region', { name: 'Dòng cần bổ sung trước khi ghi sổ' });
      expect(card).toHaveTextContent(
        'Chứng từ PC00001 (dòng 2 của tệp): bút toán có dòng chưa đúng. Hãy nhập một bên Nợ hoặc Có, số tiền lớn hơn 0',
      );
    });

    it('is why, once some of the import is posted', async () => {
      await renderImport([View], 'ei-2025-08');

      expect(await screen.findByRole('region', { name: 'Lỗi khi ghi sổ' })).toHaveTextContent(
        '1 lỗi',
      );
    });

    it('is not told of an import with nothing wrong, nor asked for once none is left to post', async () => {
      const asked: string[] = [];
      server.use(
        http.get(ISSUES_PATH, ({ params }) => {
          asked.push(String(params.id));
          return undefined;
        }),
      );
      const { unmount } = await renderImport([View]);
      await waitFor(() => expect(asked).toEqual([draft.id]));
      await within(
        await screen.findByRole('region', { name: 'Bút toán Nháp của lần nhập' }),
      ).findByRole('table');
      expect(screen.queryByRole('region', { name: /^Dòng cần bổ sung/ })).not.toBeInTheDocument();
      unmount();

      await renderImport([View], 'ei-2025-10');

      await screen.findByRole('region', { name: 'Bút toán của lần nhập' });
      expect(asked).toEqual([draft.id]);
    });

    it('is given 50 a page', async () => {
      const issues = Array.from({ length: 51 }, (_, index) =>
        issue({ entryId: `je-${index}`, documentNumber: `PC${index + 1}`, rowNo: index + 2 }),
      );
      server.use(
        http.get(ISSUES_PATH, ({ request }) =>
          HttpResponse.json(
            composeIssues(issues, Number(new URL(request.url).searchParams.get('page') ?? 1)),
          ),
        ),
      );
      await renderImport([View]);
      expect(await screen.findByRole('link', { name: 'Nháp · PC50' })).toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: 'Trang sau' }));

      expect(await screen.findByRole('link', { name: 'Nháp · PC51' })).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Nháp · PC50' })).not.toBeInTheDocument();
    });

    it('can be asked for again when it could not be read', async () => {
      server.use(
        http.get(ISSUES_PATH, () => HttpResponse.json({ code: 'INTERNAL' }, { status: 500 }), {
          once: true,
        }),
        http.get(ISSUES_PATH, () => HttpResponse.json(composeIssues([entryImportIssueFixture]))),
      );
      await renderImport([View]);
      const card = await screen.findByRole('region', { name: 'Dòng cần bổ sung trước khi ghi sổ' });
      expect(within(card).getByRole('alert')).toHaveTextContent(
        'Đã có lỗi xảy ra. Vui lòng thử lại.',
      );

      await userEvent.click(within(card).getByRole('button', { name: 'Thử lại' }));

      expect(await screen.findByRole('link', { name: 'Nháp · PC00003' })).toBeInTheDocument();
    });
  });
});
