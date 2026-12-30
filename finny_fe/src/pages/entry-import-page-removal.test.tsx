import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EEntryImportStatus,
  EJournalBlockerCode,
  EJournalEntryStatus,
  EJournalIssueSeverity,
  EMergedRowsState,
  EPermissionAction,
} from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import { ENTRY_IMPORT_ROUTE } from '@/features/journal';
import {
  composeCancelledEntryImport,
  entryImportDraftDetailFixture,
  entryImportPartlyPostedDetailFixture,
  mindraFixture,
  renderWithProviders,
  server,
  sessionUserFixture,
  signInWith,
} from '@/test-utils';

import { EntryImportPage } from './entry-import-page';

import type { IEntryImportDetail } from '@finny/shared';

const { View, Create, AmendPosted } = EPermissionAction;

const IMPORT_PATH = '*/entry-imports/:id';
const CANCEL_PATH = '*/entry-imports/:id/cancel';
const LIST = '/ledger/entry-imports';
const TIMED_OUT = { status: 504, body: { code: EApiErrorCode.UpstreamUnavailable } };
const LOST_ANSWER =
  'Máy chủ phản hồi quá lâu. Thao tác có thể đã được thực hiện: hãy kiểm tra lại trước khi thử lần nữa.';

const draft = entryImportDraftDetailFixture;
const partly = entryImportPartlyPostedDetailFixture;

interface IRefusal {
  status: number;
  body: object;
}

/** The page of `detail`, once it is read, for who may delete, cancel and look. */
const renderImport = async (detail: IEntryImportDetail) => {
  signInWith(
    [View, Create, AmendPosted].map((action) => composePermissionCode(EAuditModule.Fin13, action)),
    mindraFixture,
  );
  const view = renderWithProviders(
    <Routes>
      <Route element={<EntryImportPage />} path={ENTRY_IMPORT_ROUTE} />
      <Route element={null} path="*" />
    </Routes>,
    { locale: 'vi', route: `${LIST}/${detail.id}` },
  );
  await screen.findByRole('heading', { level: 1 });
  return view;
};

const openDialog = async (button: string): Promise<HTMLElement> => {
  await userEvent.click(screen.getByRole('button', { name: button }));
  return screen.findByRole('dialog');
};

/**
 * The write gets `refusal`, or goes through; from then on the import reads as `after`, and is not
 * there for `null`. Gives what the write was sent with.
 */
const serve = (
  detail: IEntryImportDetail,
  { refusal, after }: { refusal?: IRefusal; after?: IEntryImportDetail | null } = {},
): unknown[] => {
  const bodies: unknown[] = [];
  const answer = async (request: Request) => {
    bodies.push(await request.json());
    return refusal ? HttpResponse.json(refusal.body, { status: refusal.status }) : undefined;
  };
  server.use(
    http.delete(IMPORT_PATH, ({ request }) => answer(request)),
    http.post(CANCEL_PATH, ({ request }) => answer(request)),
    http.get(IMPORT_PATH, () => {
      const now = bodies.length > 0 && after !== undefined ? after : detail;
      return now === null
        ? HttpResponse.json({ code: EApiErrorCode.EntryImportNotFound }, { status: 404 })
        : HttpResponse.json(now);
    }),
  );
  return bodies;
};

describe('EntryImportPage "Xóa lần nhập" (UC 4.17, 5b)', () => {
  const deleteImport = async (): Promise<HTMLElement> => {
    const dialog = await openDialog('Xóa lần nhập');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));
    return dialog;
  };

  it('asks as the design does, then goes back to the list (Figma 1680:311179)', async () => {
    const bodies = serve(draft);
    const { router } = await renderImport(draft);

    const dialog = await openDialog('Xóa lần nhập');
    expect(dialog).toHaveAccessibleName('Xóa lần nhập tệp so-nhat-ky-chung-07-2025.xlsx?');
    expect(dialog).toHaveAccessibleDescription('Các bút toán nháp chưa có số nên xóa hẳn');
    expect(within(dialog).getByRole('button', { name: 'Không' })).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));

    expect(
      await screen.findByText('Đã xóa lần nhập tệp so-nhat-ky-chung-07-2025.xlsx của Mindra'),
    ).toBeInTheDocument();
    expect(bodies).toEqual([{ version: 1, draftCount: 2, takenInCount: 0, keptInCount: 0 }]);
    await waitFor(() => expect(router.state.location.pathname).toBe(LIST));
    // "Back" does not lead to the page of an import that is no more.
    expect(router.state.historyAction).toBe('REPLACE');
  });

  it('says that an import with no entry has none to lose (d11 c)', async () => {
    const empty = { ...draft, entryCount: 0, draftCount: 0 };
    serve(empty);
    await renderImport(empty);

    expect(await openDialog('Xóa lần nhập')).toHaveAccessibleDescription(
      'Lần nhập không có bút toán nào',
    );
  });

  it('says which rows go with it, and which stay (1426-q6, d11 b)', async () => {
    const [first] = draft.merged;
    if (!first) throw new Error('the import of 07/2025 merged a document');
    const shared: IEntryImportDetail = {
      ...draft,
      takenIn: [{ documentNumber: 'PC00001', fileName: 'so-nhat-ky-chung-07-2025-2.xlsx' }],
      merged: [
        {
          ...first,
          rowsState: EMergedRowsState.Kept,
          entry: {
            id: 'je-12',
            entryNumber: 'BT-2025-00012',
            documentNumber: 'PC00004',
            status: EJournalEntryStatus.Posted,
          },
        },
      ],
    };
    const bodies = serve(shared);
    await renderImport(shared);

    const dialog = await deleteImport();

    expect(dialog).toHaveTextContent(
      'Chứng từ PC00001 của tệp so-nhat-ky-chung-07-2025-2.xlsx đã gộp vào lần nhập này cũng mất theo',
    );
    expect(dialog).toHaveTextContent(
      'Các dòng của tệp đã gộp vào bút toán BT-2025-00012 vẫn giữ nguyên',
    );
    await waitFor(() => expect(bodies).toMatchObject([{ takenInCount: 1, keptInCount: 1 }]));
  });

  it.each([
    [
      'somebody else posted or changed it (5c)',
      { status: 409, body: { code: EApiErrorCode.EntryImportStale } },
      'Việc này vừa được người khác làm. Hãy tải lại trang',
    ],
    [
      'it failed on the way, and all of it was undone (7b)',
      { status: 500, body: { code: 'INTERNAL_ERROR' } },
      'Xóa lần nhập không thành công, dữ liệu chưa thay đổi. Hãy thử lại',
    ],
  ])('stays open and says why when %s', async (_case, refusal, text) => {
    serve(draft, { refusal });
    const { router } = await renderImport(draft);

    const dialog = await deleteImport();

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(text);
    expect(router.state.location.pathname).toBe(`${LIST}/${draft.id}`);
  });

  it('takes an import that is not there when no answer comes for deleted (d10 i)', async () => {
    const bodies = serve(draft, { refusal: TIMED_OUT, after: null });
    const { router } = await renderImport(draft);

    await deleteImport();

    expect(
      await screen.findByText('Đã xóa lần nhập tệp so-nhat-ky-chung-07-2025.xlsx của Mindra'),
    ).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.pathname).toBe(LIST));
    expect(bodies).toHaveLength(1);
  });

  it('says that it may have been done when the import is still there', async () => {
    const bodies = serve(draft, { refusal: TIMED_OUT });
    await renderImport(draft);

    const dialog = await deleteImport();

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(LOST_ANSWER);
    expect(bodies).toHaveLength(1);
  });
});

describe('EntryImportPage "Hủy lần nhập" (UC 4.17, 7a)', () => {
  const confirmCancelling = async (dialog: HTMLElement, reason: string): Promise<void> => {
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Lý do' }), reason);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy lần nhập' }));
  };
  const cancelImport = async (): Promise<HTMLElement> => {
    const dialog = await openDialog('Hủy lần nhập');
    await confirmCancelling(dialog, 'Nhập nhầm tệp');
    return dialog;
  };

  it('asks for the reason, then goes back to the list (Figma 1665:236466)', async () => {
    const bodies = serve(partly);
    const { router } = await renderImport(partly);

    const dialog = await openDialog('Hủy lần nhập');
    expect(dialog).toHaveAccessibleName('Hủy lần nhập tệp so-nhat-ky-chung-08-2025.xlsx?');
    expect(dialog).toHaveTextContent('Các bút toán của lần nhập sẽ Đã hủy, không khôi phục được');
    expect(dialog).toHaveTextContent('1 bút toán Nháp còn lại của lần nhập sẽ bị xóa hẳn');
    await confirmCancelling(dialog, '  Nhập nhầm tệp ');

    expect(
      await screen.findByText(
        'Đã hủy lần nhập tệp so-nhat-ky-chung-08-2025.xlsx của Mindra, 2 bút toán',
      ),
    ).toBeInTheDocument();
    expect(bodies).toEqual([
      {
        version: 2,
        draftCount: 1,
        postedCount: 2,
        takenInCount: 0,
        keptInCount: 0,
        reason: 'Nhập nhầm tệp',
      },
    ]);
    await waitFor(() => expect(router.state.location.pathname).toBe(LIST));
  });

  it('cancels nothing without a reason (7d)', async () => {
    const bodies = serve(partly);
    await renderImport(partly);
    const dialog = await openDialog('Hủy lần nhập');

    await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy lần nhập' }));

    expect(await within(dialog).findByText('Chưa nhập Lý do. Hãy nhập Lý do')).toBeInTheDocument();
    expect(within(dialog).getByRole('textbox', { name: 'Lý do' })).toBeInvalid();
    expect(bodies).toEqual([]);
  });

  it('cuts a reason past 1,000 characters, and says so', async () => {
    serve(partly);
    await renderImport(partly);
    const dialog = await openDialog('Hủy lần nhập');
    const box = within(dialog).getByRole('textbox', { name: 'Lý do' });

    await userEvent.click(box);
    await userEvent.paste('x'.repeat(1001));

    expect(box).toHaveValue('x'.repeat(1000));
    expect(
      within(dialog).getByText('Lý do tối đa 1.000 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại'),
    ).toBeInTheDocument();
  });

  it('names every locked period that keeps the entries in the books (7c)', async () => {
    const details = ['2025-07', '2025-08'].map((period) => ({
      code: EJournalBlockerCode.PeriodLocked,
      severity: EJournalIssueSeverity.Error,
      params: { period },
    }));
    const body = { code: EApiErrorCode.EntryImportCancelBlocked, mentions: ['x.xlsx'], details };
    serve(partly, { refusal: { status: 409, body } });
    await renderImport(partly);

    const dialog = await cancelImport();

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Kỳ 07/2025, 08/2025 đã khóa nên chưa hủy được lần nhập tệp so-nhat-ky-chung-08-2025.xlsx. Hãy nhờ Kế toán trưởng mở lại kỳ rồi hủy',
    );
    // What was typed is still there to be sent again.
    expect(within(dialog).getByRole('textbox', { name: 'Lý do' })).toHaveValue('Nhập nhầm tệp');
  });

  it('names an entry kept in the books for another reason', async () => {
    const details = [
      {
        code: EJournalBlockerCode.FinancialStatementsIssued,
        severity: EJournalIssueSeverity.Error,
        params: { fiscalYear: 2027, entryNumber: 'BT-2027-00003' },
      },
    ];
    const body = { code: EApiErrorCode.EntryImportCancelBlocked, details };
    serve(partly, { refusal: { status: 409, body } });
    await renderImport(partly);

    const dialog = await cancelImport();

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Chưa hủy được lần nhập tệp so-nhat-ky-chung-08-2025.xlsx vì bút toán BT-2027-00003 không hủy được. Hãy mở bút toán để xem',
    );
  });

  describe('when no answer comes in time (d10 i)', () => {
    const { id, name } = sessionUserFixture;
    const cancelled: IEntryImportDetail = {
      ...partly,
      ...composeCancelledEntryImport(partly).entryImport,
      cancelledBy: { id, name },
      cancelledAt: '2027-01-12T03:05:00.000Z',
      cancelReason: 'Nhập nhầm tệp',
    };

    it('reads from the import that it was cancelled, and does not send it again', async () => {
      const bodies = serve(partly, { refusal: TIMED_OUT, after: cancelled });
      const { router } = await renderImport(partly);

      await cancelImport();

      expect(
        await screen.findByText(
          'Đã hủy lần nhập tệp so-nhat-ky-chung-08-2025.xlsx của Mindra, 2 bút toán',
        ),
      ).toBeInTheDocument();
      await waitFor(() => expect(router.state.location.pathname).toBe(LIST));
      expect(bodies).toHaveLength(1);
    });

    it.each([
      ['nothing changed', partly],
      ['somebody else cancelled it', { ...cancelled, cancelledBy: { id: 'u-2', name } }],
    ])('says that it may have been done when %s', async (_case, after) => {
      serve(partly, { refusal: TIMED_OUT, after });
      await renderImport(partly);

      const dialog = await cancelImport();

      expect(await within(dialog).findByRole('alert')).toHaveTextContent(LOST_ANSWER);
    });
  });
});

describe('EntryImportPage left while a write waits (FIN-01 mục 6)', () => {
  it.each([
    ['Hủy lần nhập', partly],
    ['Xóa lần nhập', draft],
  ])('tells that "%s" was refused', async (button, detail) => {
    let release = (): void => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const refuse = async () => {
      await gate;
      return HttpResponse.json({ code: EApiErrorCode.EntryImportStale }, { status: 409 });
    };
    serve(detail);
    server.use(http.delete(IMPORT_PATH, refuse), http.post(CANCEL_PATH, refuse));
    const { router } = await renderImport(detail);
    const dialog = await openDialog(button);
    const reason = within(dialog).queryByRole('textbox', { name: 'Lý do' });
    if (reason) await userEvent.type(reason, 'Nhập nhầm tệp');
    await userEvent.click(within(dialog).getByRole('button', { name: /^(Hủy lần nhập|Xóa)$/ }));

    await act(async () => router.navigate(LIST));
    // The dialog says the same words: they are to come from the page the user went to.
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    release();

    expect(
      await screen.findByText('Việc này vừa được người khác làm. Hãy tải lại trang'),
    ).toBeInTheDocument();
  });
});

describe('EntryImportPage of an import cancelled since', () => {
  it('says that the merged rows are out of the draft', async () => {
    const [first] = draft.merged;
    if (!first) throw new Error('the import of 07/2025 merged a document');
    const cancelled: IEntryImportDetail = {
      ...draft,
      status: EEntryImportStatus.Cancelled,
      merged: [{ ...first, rowsState: EMergedRowsState.TakenOut }],
    };
    serve(cancelled);
    await renderImport(cancelled);

    const card = screen.getByRole('region', { name: 'Chứng từ đã gộp vào bút toán Nháp đã có' });
    expect(within(card).getByRole('link', { name: 'Đã gỡ khỏi Nháp · PC00004' })).toHaveAttribute(
      'href',
      '/ledger/entries/je-draft-pc4',
    );
  });
});
