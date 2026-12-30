import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EPermissionAction,
} from '@finny/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import { PAYROLL_IMPORT_ROUTE } from '@/features/journal';
import {
  mindraFixture,
  partlyPostedPayrollImportFixture,
  payrollImportCancelIssueFixtures,
  payrollImportDraftDetailFixture,
  payrollImportLockedPeriodIssueFixtures,
  payrollImportNobodyDetailFixture,
  payrollImportPartlyPostedDetailFixture,
  payrollImportPostIssueFixtures,
  payrollImportRefusalFixtures,
  postedPayrollImportFixture,
  renderWithProviders,
  server,
  signInWith,
} from '@/test-utils';

import { PayrollImportPage } from './payroll-import-page';

import type { IPayrollImport, IPayrollImportMark } from '@finny/shared';

const { View, Create, Update, Post, AmendPosted } = EPermissionAction;

const POST_PATH = '*/payroll-imports/:id/post';
const CANCEL_PATH = '*/payroll-imports/:id/cancel';
const DISMISS_PATH = '*/payroll-imports/:id/entries/:entryId/dismiss-mark';
const IMPORT_PATH = '*/payroll-imports/:id';

const cells = (...actions: EPermissionAction[]) =>
  actions.map((action) => composePermissionCode(EAuditModule.Fin13, action));

/** The page of an import, once it is read, for who holds `actions` of FIN-13. */
const renderImport = async (id: string, actions: EPermissionAction[]) => {
  signInWith(cells(...actions), mindraFixture);
  const view = renderWithProviders(
    <Routes>
      <Route element={<PayrollImportPage />} path={PAYROLL_IMPORT_ROUTE} />
    </Routes>,
    { locale: 'vi', route: `/ledger/payroll-imports/${id}` },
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

const openDialog = async (button: string): Promise<HTMLElement> => {
  await userEvent.click(screen.getByRole('button', { name: button }));
  return screen.findByRole('dialog');
};

/** Opens the dialog of "Ghi sổ lần nhập" and says yes. */
const postImport = async (): Promise<HTMLElement> => {
  const dialog = await openDialog('Ghi sổ lần nhập');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Ghi sổ' }));
  return dialog;
};

/** Opens the dialog of "Hủy lần nhập", gives `reason` and says yes. */
const cancelImport = async (reason = 'Sai tệp'): Promise<HTMLElement> => {
  const dialog = await openDialog('Hủy lần nhập');
  await userEvent.type(within(dialog).getByRole('textbox', { name: 'Lý do' }), reason);
  await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy lần nhập' }));
  return dialog;
};

/** What a command on the import was sent with. */
const recordBodies = (method: 'post' | 'delete', path: string): unknown[] => {
  const bodies: unknown[] = [];
  const handler = method === 'post' ? http.post : http.delete;
  server.use(
    handler(path, async ({ request }) => {
      bodies.push(await request.json());
      return undefined;
    }),
  );
  return bodies;
};

const refuse = (
  method: 'post' | 'delete',
  path: string,
  refusal: { status: number; body: object },
) =>
  server.use(
    (method === 'post' ? http.post : http.delete)(path, () =>
      HttpResponse.json(refusal.body, { status: refusal.status }),
    ),
  );

/** The command answers `answer`; from then on 09/2026 reads as `after`. */
const servePosting = (
  { status, body }: { status: number; body: object },
  after: IPayrollImport,
): void => {
  let isAnswered = false;
  server.use(
    http.post(POST_PATH, () => {
      isAnswered = true;
      return HttpResponse.json(body, { status });
    }),
    http.get(IMPORT_PATH, () =>
      HttpResponse.json(
        isAnswered
          ? { ...payrollImportDraftDetailFixture, ...after }
          : payrollImportDraftDetailFixture,
      ),
    ),
  );
};

/** The two drafts "Ghi sổ lần nhập" leaves of 09/2026, as "Dòng cần bổ sung" lists them. */
const SEPTEMBER_MARKS: IPayrollImportMark[] = payrollImportPartlyPostedDetailFixture.marks.map(
  (mark) => ({ ...mark, entryId: mark.entryId.replace('2026-11', '2026-09') }),
);

/** 09/2026 is posted but for the drafts of `marks`, each marked until "Đã kiểm, bỏ dấu" is pressed. */
const servePostingBesides = (marks: IPayrollImportMark[]): void => {
  const { payrollImport, ...posting } = partlyPostedPayrollImportFixture;
  const after = { ...payrollImport, draftCount: marks.length };
  const isLeft = (id: unknown): boolean => marks.some(({ entryId }) => entryId === id);
  const issues = payrollImportPostIssueFixtures.filter(({ entryId }) => isLeft(entryId));
  const dismissed = new Set<unknown>();
  let isPosted = false;
  server.use(
    http.post(POST_PATH, () => {
      isPosted = true;
      return HttpResponse.json({ ...posting, payrollImport: after, issues });
    }),
    http.post(DISMISS_PATH, ({ params }) => {
      dismissed.add(params.entryId);
      return HttpResponse.json(after);
    }),
    http.get(IMPORT_PATH, () =>
      HttpResponse.json({
        ...payrollImportDraftDetailFixture,
        ...(isPosted ? after : {}),
        marks: marks.filter(({ entryId }) => !dismissed.has(entryId)),
      }),
    ),
  );
};

describe('PayrollImportPage actions', () => {
  it('posts every draft as design 4.16 bước 5 to 7 draw it, then shows the list', async () => {
    const bodies = recordBodies('post', POST_PATH);
    const { router } = await renderImport('pi-2026-09', [View, Create, Post]);

    const dialog = await openDialog('Ghi sổ lần nhập');
    expect(dialog).toHaveAccessibleName('Ghi sổ 16 bút toán lương tháng 09/2026 của Mindra?');
    expect(within(dialog).getByRole('button', { name: 'Không' })).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ghi sổ' }));

    expect(
      await screen.findByText('Đã ghi sổ 16 bút toán lương tháng 09/2026 của Mindra'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'từ BT-2026-00054 đến BT-2026-00069, số chứng từ từ PKT-2026-00054 đến PKT-2026-00069',
      ),
    ).toBeInTheDocument();
    expect(bodies).toEqual([{ version: 1 }]);
    await waitFor(() => expect(router.state.location.pathname).toBe('/ledger/payroll-imports'));
  });

  it('gives the numbers of an import of a single employee on their own', async () => {
    const entryNumbers = { first: 'BT-2026-00054', last: 'BT-2026-00054' };
    const documentNumbers = { first: 'PKT-2026-00054', last: 'PKT-2026-00054' };
    server.use(
      http.post(POST_PATH, () =>
        HttpResponse.json({
          ...postedPayrollImportFixture,
          postedCount: 1,
          entryNumbers,
          documentNumbers,
        }),
      ),
    );
    await renderImport('pi-2026-09', [View, Post]);

    await postImport();

    expect(
      await screen.findByText('Đã ghi sổ 1 bút toán lương tháng 09/2026 của Mindra'),
    ).toBeInTheDocument();
    expect(screen.getByText('số BT-2026-00054, số chứng từ PKT-2026-00054')).toBeInTheDocument();
  });

  it('stays on the page when drafts are left, with what keeps each (UC 4.16, 5a; Figma 1680:308792)', async () => {
    servePosting(
      { status: 200, body: partlyPostedPayrollImportFixture },
      partlyPostedPayrollImportFixture.payrollImport,
    );
    const { router } = await renderImport('pi-2026-09', [View, Create, Post, AmendPosted]);

    await postImport();

    const notice = await screen.findByRole('status');
    expect(notice).toHaveTextContent(
      'Đã ghi sổ 14 bút toán lương tháng 09/2026 của Mindra, từ BT-2026-00054 đến BT-2026-00067, số chứng từ từ PKT-2026-00054 đến PKT-2026-00067',
    );
    expect(notice).toHaveTextContent(
      'Còn 2 bút toán chưa ghi sổ, đang giữ Nháp. Hãy bổ sung theo lỗi của từng bút toán rồi ghi sổ tiếp',
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/ledger/payroll-imports/pi-2026-09');

    const card = screen.getByRole('region', { name: 'Lỗi khi ghi sổ' });
    expect(card).toHaveTextContent('2 lỗi');
    const [header, ...rows] = within(card).getAllByRole('row');
    expect(header).toHaveTextContent('Bút toánDòng của tệpLỗi');
    expect(rows.map((row) => row.textContent)).toEqual([
      'Nháp · NV-00034NV-0003 (dòng 4 của tệp): tài khoản 6421 bắt buộc có phòng ban. Hãy chọn phòng ban',
      'Nháp · NV-00078NV-0007 (dòng 8 của tệp): phòng ban KTX không dùng được. Hãy chọn phòng ban đang dùng',
    ]);
    expect(within(card).getByRole('link', { name: 'Nháp · NV-0003' })).toHaveAttribute(
      'href',
      '/ledger/entries/je-pi-2026-09-03',
    );
    // What was posted can only be cancelled, what is left can be posted.
    expect(listButtons()).toEqual(['Hủy lần nhập', 'Ghi sổ lần nhập']);
  });

  it('tells no more of the department of a draft once its mark is taken off (UC 4.16, 2k)', async () => {
    servePostingBesides(SEPTEMBER_MARKS);
    await renderImport('pi-2026-09', [View, Update, Post]);
    await postImport();
    const card = await screen.findByRole('region', { name: 'Lỗi khi ghi sổ' });
    expect(within(card).getAllByRole('link')).toHaveLength(2);

    await userEvent.click(screen.getByRole('button', { name: 'Đã kiểm, bỏ dấu dòng 8 của tệp' }));

    // What keeps the other draft is still to be put right.
    await waitFor(() => expect(within(card).getAllByRole('link')).toHaveLength(1));
    expect(within(card).getByRole('link', { name: 'Nháp · NV-0003' })).toBeInTheDocument();
    expect(card).toHaveTextContent('1 lỗi');
    const [notice, toast] = screen.getAllByRole('status');
    expect(notice).toHaveTextContent('Còn 2 bút toán chưa ghi sổ, đang giữ Nháp');
    expect(toast).toHaveTextContent('Đã bỏ dấu dòng 8 của tệp');
  });

  it('has nothing left to put right once the last mark is taken off (UC 4.16, 2k)', async () => {
    servePostingBesides(SEPTEMBER_MARKS.filter(({ canDismiss }) => canDismiss));
    await renderImport('pi-2026-09', [View, Update, Post]);
    await postImport();
    await screen.findByRole('region', { name: 'Lỗi khi ghi sổ' });
    expect(screen.getByRole('status')).toHaveTextContent(
      'Còn 1 bút toán chưa ghi sổ, đang giữ Nháp',
    );

    await userEvent.click(screen.getByRole('button', { name: 'Đã kiểm, bỏ dấu dòng 8 của tệp' }));

    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Lỗi khi ghi sổ' })).not.toBeInTheDocument(),
    );
    expect(
      screen.queryByRole('region', { name: 'Dòng cần bổ sung trước khi ghi sổ' }),
    ).not.toBeInTheDocument();
    // The notice of the posting is gone too: the toast is the one thing told.
    expect(screen.getByRole('status')).toHaveTextContent('Đã bỏ dấu dòng 8 của tệp');
    expect(listButtons()).toEqual(['Ghi sổ lần nhập']);
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
  });

  it('reads the import again once the dialog of a lost answer is closed, and not before', async () => {
    let reads = 0;
    const versions: unknown[] = [];
    server.use(
      http.post(POST_PATH, async ({ request }) => {
        versions.push(await request.json());
        return HttpResponse.json({}, { status: 504 });
      }),
      http.get(IMPORT_PATH, () => {
        reads += 1;
        // It was posted all the same.
        const now = reads > 1 ? postedPayrollImportFixture.payrollImport : {};
        return HttpResponse.json({ ...payrollImportDraftDetailFixture, ...now });
      }),
    );
    await renderImport('pi-2026-09', [View, Create, Post, AmendPosted]);

    const dialog = await postImport();

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Thao tác có thể đã được thực hiện: hãy kiểm tra lại',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ghi sổ' }));
    await waitFor(() => expect(versions).toHaveLength(2));
    await within(dialog).findByRole('alert');
    // The same press for the server, by the version read first.
    expect(versions).toEqual([{ version: 1 }, { version: 1 }]);
    expect(reads).toBe(1);

    await userEvent.click(within(dialog).getByRole('button', { name: 'Không' }));

    await waitFor(() => expect(listButtons()).toEqual(['Hủy lần nhập']));
    expect(reads).toBe(2);
  });

  it.each([
    ['Hủy lần nhập', 'pi-2026-12', async () => cancelImport()],
    [
      'Xóa lần nhập',
      'pi-2026-09',
      async () => {
        const dialog = await openDialog('Xóa lần nhập');
        await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));
        return dialog;
      },
    ],
  ])('reads it again too after a "%s" with no answer in time', async (_action, id, send) => {
    const noAnswer = { status: 504, body: {} };
    refuse('post', CANCEL_PATH, noAnswer);
    refuse('delete', IMPORT_PATH, noAnswer);
    await renderImport(id, [View, Create, AmendPosted]);
    let reads = 0;
    server.use(
      http.get(IMPORT_PATH, () => {
        reads += 1;
        return undefined;
      }),
    );

    const dialog = await send();

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Thao tác có thể đã được thực hiện: hãy kiểm tra lại',
    );
    expect(reads).toBe(0);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Không' }));
    await waitFor(() => expect(reads).toBe(1));
  });

  it('posts the drafts left of an import posted in part (UC 4.16, 5a)', async () => {
    const bodies = recordBodies('post', POST_PATH);
    const { router } = await renderImport('pi-2026-11', [View, Post]);

    const dialog = await openDialog('Ghi sổ lần nhập');
    expect(dialog).toHaveAccessibleName('Ghi sổ 2 bút toán lương tháng 11/2026 của Mindra?');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ghi sổ' }));

    expect(
      await screen.findByText('Đã ghi sổ 2 bút toán lương tháng 11/2026 của Mindra'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'từ BT-2026-00034 đến BT-2026-00035, số chứng từ từ PKT-2026-00034 đến PKT-2026-00035',
      ),
    ).toBeInTheDocument();
    expect(bodies).toEqual([{ version: 2 }]);
    await waitFor(() => expect(router.state.location.pathname).toBe('/ledger/payroll-imports'));
  });

  it('says so when none of the drafts could be posted (UC 4.16, 5a)', async () => {
    refuse('post', POST_PATH, payrollImportRefusalFixtures.postBlocked);
    const { router } = await renderImport('pi-2026-09', [View, Create, Post]);

    await postImport();

    const notice = await screen.findByRole('alert');
    expect(notice).toHaveTextContent(
      'Chưa ghi sổ được bút toán nào của lần nhập lương tháng 09/2026',
    );
    expect(notice).toHaveTextContent('Hãy bổ sung theo các lỗi ở danh sách rồi ghi sổ tiếp');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const card = screen.getByRole('region', { name: 'Lỗi khi ghi sổ' });
    expect(within(card).getAllByRole('link')).toHaveLength(2);
    expect(router.state.location.pathname).toBe('/ledger/payroll-imports/pi-2026-09');
    expect(listButtons()).toEqual(['Xóa lần nhập', 'Ghi sổ lần nhập']);
  });

  it.each([
    [
      'the period was locked since the import was made',
      payrollImportRefusalFixtures.periodLocked,
      'Kỳ 09/2026 đã khóa. Hãy nhờ Kế toán trưởng mở lại kỳ rồi ghi sổ',
    ],
    [
      'the company names no chief accountant',
      { status: 409, body: { code: EApiErrorCode.ChiefAccountantMissing } },
      'Mindra chưa khai báo kế toán trưởng. Hãy nhờ quản trị viên tại Hoàn Long khai báo ở màn hình Khai báo pháp nhân rồi ghi sổ',
    ],
    [
      'the books are busy',
      { status: 409, body: { code: EApiErrorCode.LedgerBusy } },
      'Sổ đang bận xử lý một thao tác khác. Hãy thử lại sau ít phút.',
    ],
    [
      'it failed on the way, and all of it was undone (UC 4.16, 7b)',
      { status: 500, body: { code: 'INTERNAL_ERROR', message: 'boom' } },
      'Ghi sổ lần nhập không thành công, dữ liệu chưa thay đổi. Hãy thử lại',
    ],
  ])('says in the dialog why nothing was posted when %s', async (_case, refusal, text) => {
    refuse('post', POST_PATH, refusal);
    await renderImport('pi-2026-09', [View, Post]);

    const dialog = await postImport();

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(text);
    expect(screen.queryByRole('region', { name: 'Lỗi khi ghi sổ' })).not.toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Ghi sổ' })).toBeEnabled();
  });

  it('says someone else acted first, and reads the import again (UC 4.16, 5c)', async () => {
    servePosting(payrollImportRefusalFixtures.notDraft, postedPayrollImportFixture.payrollImport);
    await renderImport('pi-2026-09', [View, Post]);

    const dialog = await postImport();

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Việc này vừa được người khác làm. Hãy tải lại trang',
    );
    // Behind the dialog the import is posted: the question asked stays as it was.
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Ghi sổ lần nhập' })).not.toBeInTheDocument(),
    );
    expect(dialog).toHaveAccessibleName('Ghi sổ 16 bút toán lương tháng 09/2026 của Mindra?');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Không' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(listButtons()).toEqual([]);
  });

  it('says who deleted the import meanwhile, and leaves it on screen (UC 4.16, 5c)', async () => {
    refuse('post', POST_PATH, payrollImportRefusalFixtures.removed);
    const { queryClient } = await renderImport('pi-2026-09', [View, Post]);
    let isReadAgain = false;
    server.use(
      http.get(IMPORT_PATH, () => {
        isReadAgain = true;
        return HttpResponse.json({ code: EApiErrorCode.PayrollImportNotFound }, { status: 404 });
      }),
    );

    const dialog = await postImport();

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Lần nhập lương tháng 09/2026 đã được Lê Minh Châu, Kế toán trưởng, xóa lúc 10:05 12/01/2027. Hãy tải lại trang',
    );
    // Read again and not found: what was on screen stays.
    await waitFor(() => expect(isReadAgain).toBe(true));
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(dialog).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Bảng lương 09/2026 — kết quả nhập' }),
    ).toBeInTheDocument();
  });

  it('deletes a draft and goes back to the list (UC 4.16, 5b; Figma 1665:235774)', async () => {
    const bodies = recordBodies('delete', IMPORT_PATH);
    const { router } = await renderImport('pi-2026-09', [View, Create]);

    const dialog = await openDialog('Xóa lần nhập');

    expect(dialog).toHaveAccessibleName('Xóa lần nhập lương tháng 09/2026?');
    expect(dialog).toHaveAccessibleDescription('Các bút toán nháp chưa có số nên xóa hẳn');
    expect(
      within(dialog).getByText('bang-luong-09-2026.xlsx, nhập lúc 15:40 07/01/2027'),
    ).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));

    expect(
      await screen.findByText('Đã xóa lần nhập lương tháng 09/2026 của Mindra'),
    ).toBeInTheDocument();
    expect(bodies).toEqual([{ version: 1 }]);
    await waitFor(() => expect(router.state.location.pathname).toBe('/ledger/payroll-imports'));
    // "Back" does not lead to the page of an import that is no more.
    expect(router.state.historyAction).toBe('REPLACE');
  });

  it('deletes an import with no entry, which has only its file to lose', async () => {
    server.use(http.get(IMPORT_PATH, () => HttpResponse.json(payrollImportNobodyDetailFixture)));
    await renderImport('pi-2026-07', [View, Create]);

    const dialog = await openDialog('Xóa lần nhập');

    expect(dialog).toHaveAccessibleDescription('Lần nhập không có bút toán nào');
  });

  it('tells an import that is not there any more as deleted', async () => {
    refuse('delete', IMPORT_PATH, payrollImportRefusalFixtures.notFound);
    const { router } = await renderImport('pi-2026-09', [View, Create]);

    const dialog = await openDialog('Xóa lần nhập');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));

    expect(
      await screen.findByText('Đã xóa lần nhập lương tháng 09/2026 của Mindra'),
    ).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.pathname).toBe('/ledger/payroll-imports'));
  });

  it('says nothing was deleted when deleting failed on the way', async () => {
    refuse('delete', IMPORT_PATH, { status: 500, body: { code: 'INTERNAL_ERROR' } });
    await renderImport('pi-2026-09', [View, Create]);

    const dialog = await openDialog('Xóa lần nhập');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Xóa lần nhập không thành công, dữ liệu chưa thay đổi. Hãy thử lại',
    );
  });

  it('cancels a posted import with the reason it asks for (UC 4.16, 7a; Figma 1665:235673)', async () => {
    const bodies = recordBodies('post', CANCEL_PATH);
    const { router } = await renderImport('pi-2026-12', [View, AmendPosted]);

    const dialog = await openDialog('Hủy lần nhập');
    expect(dialog).toHaveAccessibleName('Hủy lần nhập lương tháng 12/2026?');
    expect(dialog).toHaveAccessibleDescription(
      'Các bút toán của lần nhập sẽ Đã hủy, không khôi phục được',
    );
    expect(
      within(dialog).getByText('bang-luong-12-2026.xlsx, nhập lúc 10:20 05/01/2027'),
    ).toBeInTheDocument();
    const confirm = within(dialog).getByRole('button', { name: 'Hủy lần nhập' });
    await userEvent.click(confirm);

    const reason = within(dialog).getByRole('textbox', { name: 'Lý do' });
    expect(reason).toHaveAccessibleDescription('Chưa nhập Lý do. Hãy nhập Lý do');
    expect(bodies).toEqual([]);

    await userEvent.type(reason, '  Nhập nhầm tệp của tháng 11  ');
    await userEvent.click(confirm);

    expect(
      await screen.findByText('Đã hủy lần nhập lương tháng 12/2026 của Mindra, 18 bút toán'),
    ).toBeInTheDocument();
    expect(bodies).toEqual([{ version: 2, reason: 'Nhập nhầm tệp của tháng 11' }]);
    await waitFor(() => expect(router.state.location.pathname).toBe('/ledger/payroll-imports'));
  });

  it('warns that the drafts left go for good with an import posted in part (UC 4.16, 7a)', async () => {
    await renderImport('pi-2026-11', [View, AmendPosted]);

    const dialog = await openDialog('Hủy lần nhập');
    expect(
      within(dialog).getByText('2 bút toán Nháp còn lại của lần nhập sẽ bị xóa hẳn'),
    ).toBeInTheDocument();
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Lý do' }), 'Sai tệp');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy lần nhập' }));

    // Those cancelled, not those deleted with them.
    expect(
      await screen.findByText('Đã hủy lần nhập lương tháng 11/2026 của Mindra, 16 bút toán'),
    ).toBeInTheDocument();
  });

  it('cuts a reason pasted past 1.000 characters, and sends none longer (MSG-CHUNG-20, 21)', async () => {
    const bodies = recordBodies('post', CANCEL_PATH);
    await renderImport('pi-2026-12', [View, AmendPosted]);
    const dialog = await openDialog('Hủy lần nhập');
    const reason = within(dialog).getByRole('textbox', { name: 'Lý do' });

    await userEvent.click(reason);
    await userEvent.paste('a'.repeat(1200));

    expect(
      await within(dialog).findByText(
        'Lý do tối đa 1.000 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại',
      ),
    ).toBeInTheDocument();
    expect(reason).toHaveValue('a'.repeat(1000));

    fireEvent.change(reason, { target: { value: 'a'.repeat(1001) } });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy lần nhập' }));

    expect(reason).toHaveAccessibleDescription('Lý do tối đa 1.000 ký tự. Hãy rút gọn');
    expect(bodies).toEqual([]);
  });

  it('says which period to reopen when it keeps the import from being cancelled (UC 4.16, 7c)', async () => {
    refuse('post', CANCEL_PATH, payrollImportRefusalFixtures.cancelPeriodLocked);
    await renderImport('pi-2026-12', [View, AmendPosted]);

    const dialog = await cancelImport();

    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent(
      'Kỳ 12/2026 đã khóa nên chưa hủy được lần nhập lương tháng 12/2026. Hãy nhờ Kế toán trưởng mở lại kỳ rồi hủy',
    );
    expect(within(alert).queryByRole('link')).not.toBeInTheDocument();
  });

  it('names each entry that cannot be cancelled, and cancels none (UC 4.16, 7a)', async () => {
    const [first] = payrollImportCancelIssueFixtures;
    refuse('post', CANCEL_PATH, {
      status: 409,
      body: {
        code: EApiErrorCode.PayrollImportCancelBlocked,
        // Two things wrong with the first of them: it is one entry to open.
        details: [...payrollImportCancelIssueFixtures, first],
      },
    });
    await renderImport('pi-2026-12', [View, AmendPosted]);

    const dialog = await cancelImport();

    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent(
      'Chưa hủy được: 2 bút toán không hủy được nên không bút toán nào của lần nhập bị hủy. Hãy mở từng bút toán để xem',
    );
    expect(within(alert).getAllByRole('link')).toHaveLength(2);
    expect(within(alert).getByRole('link', { name: 'Bút toán BT-2026-00036' })).toHaveAttribute(
      'href',
      '/ledger/entries/je-pi-2026-12-01',
    );
    // The journal has no sentence for this reason: that of the dialog says it.
    expect(within(alert).getAllByRole('listitem')).toHaveLength(2);
  });

  it('names the locked period and the entries when both keep it from being cancelled', async () => {
    refuse('post', CANCEL_PATH, {
      status: 409,
      body: {
        code: EApiErrorCode.PayrollImportCancelBlocked,
        details: [...payrollImportLockedPeriodIssueFixtures, ...payrollImportCancelIssueFixtures],
      },
    });
    await renderImport('pi-2026-12', [View, AmendPosted]);

    const dialog = await cancelImport();

    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent('Kỳ 12/2026 đã khóa nên chưa hủy được');
    expect(within(alert).getAllByRole('link')).toHaveLength(2);
  });

  it('closes a dialog without sending anything', async () => {
    const bodies = recordBodies('delete', IMPORT_PATH);
    await renderImport('pi-2026-09', [View, Create]);

    const dialog = await openDialog('Xóa lần nhập');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Không' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(bodies).toEqual([]);
  });

  it.each([
    ['a draft, for who may only look', 'pi-2026-09', [View], []],
    ['a draft, for who may only post', 'pi-2026-09', [View, Post], ['Ghi sổ lần nhập']],
    [
      'a draft, for who may do everything',
      'pi-2026-09',
      [View, Create, Post, AmendPosted],
      ['Xóa lần nhập', 'Ghi sổ lần nhập'],
    ],
    [
      'an import posted in part',
      'pi-2026-11',
      [View, Create, Post, AmendPosted],
      ['Hủy lần nhập', 'Ghi sổ lần nhập'],
    ],
    ['a posted import', 'pi-2026-12', [View, Create, Post, AmendPosted], ['Hủy lần nhập']],
    ['a posted import, without the cell to cancel', 'pi-2026-12', [View, Create, Post], []],
    ['a cancelled import', 'pi-2026-10', [View, Create, Post, AmendPosted], []],
  ])('offers on %s only what its cells allow', async (_case, id, actions, buttons) => {
    await renderImport(id, actions);

    expect(listButtons()).toEqual(buttons);
  });
});
