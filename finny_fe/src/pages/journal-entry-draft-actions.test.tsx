import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  ECompanyRole,
  EJournalEntryStatus,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EJournalNoticeCode,
  EMissingAttachmentReason,
  EPermissionAction,
} from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import {
  findToast,
  journalEntryDetailFixture,
  mindraFixture,
  postedJournalEntryDetailFixture,
  postedJournalEntryFixture,
  renderWithProviders,
  server,
  signInWith,
} from '@/test-utils';

import { JournalEntryPage } from './journal-entry-page';

import type { IJournalEntryDetail, IJournalNotice } from '@finny/shared';

const FIN13 = [EPermissionAction.View, EPermissionAction.Delete, EPermissionAction.Post].map(
  (action) => composePermissionCode(EAuditModule.Fin13, action),
);

/** Who, by which role and when, as a refusal names them: 10:05 on 12/01/2027 in Hà Nội. */
const CHAU = ['Lê Minh Châu', ECompanyRole.ChiefAccountant, '2027-01-12T03:05:00.000Z'];

/** The draft of the handlers, or `entry` when given. */
const renderDraft = (entry?: IJournalEntryDetail) => {
  signInWith(FIN13, mindraFixture);
  if (entry) server.use(http.get('*/journal-entries/:id', () => HttpResponse.json(entry)));
  return renderWithProviders(
    <Routes>
      <Route element={<JournalEntryPage />} path="ledger/entries/:entryId" />
      <Route element={<main>another page</main>} path="*" />
    </Routes>,
    { locale: 'vi', route: `/ledger/entries/${entry?.id ?? journalEntryDetailFixture.id}` },
  );
};

/** "Ghi sổ" goes through: the page then reads the entry as posted. */
const postWith = (notices: IJournalNotice[]) => {
  let current = journalEntryDetailFixture;
  server.use(
    http.get('*/journal-entries/:id', () => HttpResponse.json(current)),
    http.post('*/journal-entries/:id/post', () => {
      current = postedJournalEntryDetailFixture;
      return HttpResponse.json({ entry: postedJournalEntryFixture, notices });
    }),
  );
};

/** The pair of a label and its value in the card of the entry. */
const pairOf = (label: string) => screen.getByText(label).parentElement;

const refusePost = (body: object, status = 422) =>
  server.use(http.post('*/journal-entries/:id/post', () => HttpResponse.json(body, { status })));

const pressPost = async () => {
  await userEvent.click(await screen.findByRole('button', { name: 'Ghi sổ' }));
};

describe('JournalEntryPage of a draft', () => {
  it('offers "Sửa", "Xóa", "Ghi sổ" to a draft', async () => {
    renderDraft();

    expect(await screen.findByRole('link', { name: 'Sửa' })).toHaveAttribute(
      'href',
      '/ledger/entries/je-1/edit',
    );
    expect(screen.getByRole('button', { name: 'Xóa' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ghi sổ' })).toBeInTheDocument();
  });

  it('shows no button of a draft on a posted entry', async () => {
    renderDraft(postedJournalEntryDetailFixture);

    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Sửa' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ghi sổ' })).not.toBeInTheDocument();
  });

  it('deletes the draft after the question, then leaves for the drafts tab', async () => {
    const sent: unknown[] = [];
    server.use(
      http.delete('*/journal-entries/:id', async ({ request }) => {
        sent.push(await request.json());
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { router } = renderDraft();

    await userEvent.click(await screen.findByRole('button', { name: 'Xóa' }));
    const dialog = await screen.findByRole('dialog', { name: 'Xóa bút toán nháp này?' });
    expect(within(dialog).getByText('Bút toán chưa có số nên xóa hẳn.')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/ledger/journal/drafts'));
    expect(sent).toEqual([{ version: journalEntryDetailFixture.version }]);
    expect(await screen.findByText('Đã xóa bút toán nháp')).toBeInTheDocument();
  });

  it.each([
    [
      'changed',
      EApiErrorCode.JournalEntryChanged,
      ['BT-2027-00001', ...CHAU],
      'Bút toán BT-2027-00001 đã được Lê Minh Châu, Kế toán trưởng, đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    ],
    [
      'deleted',
      EApiErrorCode.JournalEntryRemoved,
      CHAU,
      'Bút toán đã được Lê Minh Châu, Kế toán trưởng, xóa lúc 10:05 12/01/2027. Hãy tải lại trang',
    ],
  ])(
    'keeps the question open to tell who %s the draft first',
    async (_did, code, mentions, text) => {
      const sent: unknown[] = [];
      renderDraft();
      await userEvent.click(await screen.findByRole('button', { name: 'Xóa' }));
      const dialog = await screen.findByRole('dialog', { name: 'Xóa bút toán nháp này?' });
      server.use(
        http.get('*/journal-entries/:id', () =>
          code === EApiErrorCode.JournalEntryChanged
            ? HttpResponse.json(postedJournalEntryDetailFixture)
            : HttpResponse.json({ code: EApiErrorCode.JournalEntryNotFound }, { status: 404 }),
        ),
        http.delete('*/journal-entries/:id', async ({ request }) => {
          sent.push(await request.json());
          return HttpResponse.json({ code, mentions }, { status: 409 });
        }),
      );

      await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));

      expect(await within(dialog).findByText(text)).toBeInTheDocument();
      // What was read since is not deleted unseen: the question is still about the version it named.
      await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));
      await waitFor(() => expect(sent).toHaveLength(2));
      const { version } = journalEntryDetailFixture;
      expect(sent).toEqual([{ version }, { version }]);
      expect(await within(dialog).findByText(text)).toBeInTheDocument();
    },
  );

  it('lists all that kept the draft from the books, at once', async () => {
    refusePost({
      code: EApiErrorCode.JournalEntryPostBlocked,
      details: [
        {
          code: EJournalIssueCode.LineDimensionRequired,
          severity: EJournalIssueSeverity.Error,
          lineNo: 1,
          params: { dimension: 'EXPENSE_ITEM', accountCode: '6427' },
        },
        {
          code: EJournalIssueCode.LineFundSourceRequired,
          severity: EJournalIssueSeverity.Error,
          lineNo: 2,
          params: { accountCode: '1121' },
        },
      ],
    });
    renderDraft();
    await pressPost();

    const refusal = await screen.findByRole('alert');
    expect(refusal).toHaveTextContent('Chưa ghi sổ được bút toán. Sửa các lỗi sau rồi ghi sổ lại:');
    expect(
      within(refusal).getByText(
        'Dòng 2: tài khoản 1121 bắt buộc có nguồn tiền. Hãy chọn nguồn tiền',
      ),
    ).toBeInTheDocument();
    // The history of the entry is a list of its own.
    expect(within(refusal).getAllByRole('listitem')).toHaveLength(2);
  });

  it('leads to the pay of the month that keeps one made again from the books (UC 4.16, 2i)', async () => {
    refusePost({
      code: EApiErrorCode.JournalEntryPostBlocked,
      details: [
        {
          code: EJournalIssueCode.EmployeePaidAlready,
          severity: EJournalIssueSeverity.Error,
          params: {
            employeeCode: 'NV012',
            salaryMonth: '2025-07',
            holderId: 'je-9',
            holderStatus: EJournalEntryStatus.Draft,
            holderNumber: null,
            holderDate: '2025-07-31',
          },
        },
      ],
    });
    renderDraft();
    await pressPost();

    const refusal = await screen.findByRole('alert');
    expect(refusal).toHaveTextContent('Chưa ghi sổ được bút toán');
    expect(refusal).toHaveTextContent(
      'Nhân viên NV012 đã có lương nhập bù tháng 07/2025 ở bút toán nháp ngày 31/07/2025. Hãy xóa bút toán nháp đó rồi làm lại',
    );
    expect(within(refusal).getByRole('link', { name: 'Mở bút toán nháp' })).toHaveAttribute(
      'href',
      '/ledger/entries/je-9',
    );
  });

  it('marks the line and the box that kept the draft from the books (UC 4.4 6j)', async () => {
    refusePost({
      code: EApiErrorCode.JournalEntryPostBlocked,
      details: [
        {
          code: EJournalIssueCode.EntryReferenceInactive,
          severity: EJournalIssueSeverity.Error,
          field: 'documentTypeId',
          params: { reference: 'PKT' },
        },
        {
          code: EJournalIssueCode.LineReferenceInactive,
          severity: EJournalIssueSeverity.Error,
          lineNo: 1,
          field: 'departmentId',
          params: { reference: 'KT' },
        },
      ],
    });
    renderDraft();
    await pressPost();

    expect(
      await screen.findByText('Chưa ghi sổ được bút toán. Sửa các lỗi sau rồi ghi sổ lại:'),
    ).toBeVisible();
    expect(screen.getByRole('row', { name: /^1 6427 / })).toHaveClass(/refused/);
    expect(screen.getByRole('row', { name: /^2 1121 / })).not.toHaveClass(/refused/);
    expect(pairOf('Loại chứng từ')).toHaveClass(/refused/);
    expect(pairOf('Số chứng từ')).not.toHaveClass(/refused/);
  });

  it('says the one reason the server gives without a list', async () => {
    refusePost({ code: EApiErrorCode.ChiefAccountantMissing });
    renderDraft();
    await pressPost();

    expect(await screen.findByText('Chưa ghi sổ được bút toán')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Mindra chưa khai báo kế toán trưởng. Hãy nhờ quản trị viên tại Hoàn Long khai báo ở màn hình Khai báo pháp nhân rồi ghi sổ',
      ),
    ).toBeInTheDocument();
  });

  it.each([
    [
      'stopped half-way (UC 4.4 8d)',
      500,
      { code: EApiErrorCode.Internal },
      'Ghi sổ không thành công, dữ liệu chưa thay đổi. Hãy thử lại',
    ],
    [
      'never had the books to itself (#50)',
      409,
      { code: EApiErrorCode.LedgerBusy },
      'Ghi sổ không thành công, dữ liệu chưa thay đổi. Hãy thử lại',
    ],
    [
      'found the period locked since (UC 4.4 3a)',
      409,
      { code: EApiErrorCode.PeriodLocked, mentions: ['2027-01'] },
      'Kỳ 01/2027 đã khóa. Hãy chọn ngày hạch toán thuộc kỳ đang mở',
    ],
    [
      'found the draft changed by someone else (MSG-CHUNG-02)',
      409,
      { code: EApiErrorCode.JournalEntryChanged, mentions: ['', ...CHAU] },
      'Bút toán đã được Lê Minh Châu, Kế toán trưởng, đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    ],
    [
      'found it changed in another tab (MSG-CHUNG-03)',
      409,
      { code: EApiErrorCode.JournalEntryChangedByYou, mentions: ['', CHAU[2]] },
      'Bạn vừa đổi bút toán ở thẻ trình duyệt khác lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    ],
    [
      'found it deleted (MSG-CHUNG-10)',
      409,
      { code: EApiErrorCode.JournalEntryRemoved, mentions: CHAU },
      'Bút toán đã được Lê Minh Châu, Kế toán trưởng, xóa lúc 10:05 12/01/2027. Hãy tải lại trang',
    ],
  ])('says so when the posting %s', async (_what, status, body, text) => {
    refusePost(body, status);
    renderDraft();
    await pressPost();

    expect(await screen.findByText('Chưa ghi sổ được bút toán')).toBeInTheDocument();
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('says that someone else has posted the entry already (UC 4.4 8b)', async () => {
    refusePost(
      { code: EApiErrorCode.JournalEntryNotDraft, mentions: ['POSTED', 'BT-2027-00001'] },
      409,
    );
    renderDraft();
    await pressPost();

    expect(await screen.findByText('Không ghi sổ lại được')).toBeInTheDocument();
    expect(
      screen.getByText('Bút toán đã được ghi sổ. Hãy tải lại trang để xem'),
    ).toBeInTheDocument();
  });

  it('marks the box each reason of the server is about, one without a list too', async () => {
    refusePost({
      code: EApiErrorCode.JournalEntryPostBlocked,
      details: [
        {
          code: EJournalIssueCode.DocumentInfoMissing,
          severity: EJournalIssueSeverity.Error,
          params: { missing: ['documentTypeId', 'documentDate'] },
        },
      ],
    });
    renderDraft();
    await pressPost();
    await waitFor(() => expect(pairOf('Loại chứng từ')).toHaveClass(/refused/));
    expect(pairOf('Ngày chứng từ')).toHaveClass(/refused/);
    expect(pairOf('Số chứng từ')).not.toHaveClass(/refused/);

    refusePost({ code: EApiErrorCode.PeriodLocked, mentions: ['2027-01'] }, 409);
    await pressPost();

    await waitFor(() => expect(pairOf('Ngày hạch toán')).toHaveClass(/refused/));
    expect(pairOf('Ngày chứng từ')).not.toHaveClass(/refused/);
  });

  it('says that it does not know when the answer came too late, the draft being one still', async () => {
    refusePost({}, 504);
    renderDraft();
    await pressPost();

    expect(await screen.findByText('Chưa rõ bút toán đã được ghi sổ hay chưa')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Máy chủ phản hồi quá lâu. Thao tác có thể đã được thực hiện: hãy kiểm tra lại trước khi thử lần nữa.',
      ),
    ).toBeInTheDocument();
  });

  it('shows the entry as posted when the answer that came too late had posted it', async () => {
    let current = journalEntryDetailFixture;
    server.use(
      http.get('*/journal-entries/:id', () => HttpResponse.json(current)),
      http.post('*/journal-entries/:id/post', () => {
        current = postedJournalEntryDetailFixture;
        return HttpResponse.json({}, { status: 504 });
      }),
    );
    renderDraft();
    await pressPost();

    expect(await screen.findByRole('heading', { name: /BT-2027-00001/ })).toBeInTheDocument();
    expect(screen.queryByText('Chưa rõ bút toán đã được ghi sổ hay chưa')).not.toBeInTheDocument();
    expect(screen.getByText('Đã ghi sổ bút toán BT-2027-00001')).toBeInTheDocument();
  });

  it('asks no more to load the page again once the entry was posted', async () => {
    refusePost({ code: EApiErrorCode.JournalEntryChanged, mentions: ['', ...CHAU] }, 409);
    const { queryClient } = renderDraft();
    await pressPost();
    expect(await screen.findByText('Chưa ghi sổ được bút toán')).toBeInTheDocument();

    server.use(
      http.get('*/journal-entries/:id', () => HttpResponse.json(postedJournalEntryDetailFixture)),
    );
    await act(async () => queryClient.invalidateQueries());

    expect(await screen.findByRole('heading', { name: /BT-2027-00001/ })).toBeInTheDocument();
    expect(screen.queryByText('Chưa ghi sổ được bút toán')).not.toBeInTheDocument();
  });

  it('no longer says why it was refused once the draft was saved again', async () => {
    refusePost({
      code: EApiErrorCode.JournalEntryPostBlocked,
      details: [
        {
          code: EJournalIssueCode.LineReferenceInactive,
          severity: EJournalIssueSeverity.Error,
          lineNo: 1,
          field: 'departmentId',
          params: { reference: 'KT' },
        },
      ],
    });
    const { queryClient } = renderDraft();
    await pressPost();
    const findRow = () => screen.findByRole('row', { name: /^1 6427 / });
    await waitFor(async () => expect(await findRow()).toHaveClass(/refused/));

    const { version } = journalEntryDetailFixture;
    server.use(
      http.get('*/journal-entries/:id', () =>
        HttpResponse.json({ ...journalEntryDetailFixture, version: version + 1 }),
      ),
    );
    await act(async () => queryClient.invalidateQueries());

    await waitFor(async () => expect(await findRow()).not.toHaveClass(/refused/));
    expect(screen.queryByText('Chưa ghi sổ được bút toán')).not.toBeInTheDocument();
  });

  it('says of a draft just saved that its posting failed, and changed nothing (4.4 8d)', async () => {
    const { router } = renderDraft();
    await screen.findByRole('button', { name: 'Ghi sổ' });
    const { id, version } = journalEntryDetailFixture;

    await act(async () =>
      router.navigate(`/ledger/entries/${id}`, {
        state: {
          entryOutcome: {
            issues: [],
            notices: [],
            postResult: { posted: false, code: EApiErrorCode.Internal, issues: [] },
            foundOn: { version, pageLoad: 1 },
          },
        },
      }),
    );

    expect(await screen.findByText('Chưa ghi sổ được bút toán')).toBeInTheDocument();
    expect(
      screen.getByText('Ghi sổ không thành công, dữ liệu chưa thay đổi. Hãy thử lại'),
    ).toBeInTheDocument();
  });

  it('keeps over F5 why it was refused, but not that the page is to be loaded again', async () => {
    const { router } = renderDraft();
    await screen.findByRole('button', { name: 'Ghi sổ' });
    const openAfterReload = async (code: EApiErrorCode | null) =>
      act(async () =>
        router.navigate(`/ledger/entries/${journalEntryDetailFixture.id}`, {
          state: {
            entryOutcome: {
              issues: [],
              notices: [],
              postResult: { posted: false, code, issues: [] },
              isAnswerLost: code === null,
              foundOn: { version: journalEntryDetailFixture.version, pageLoad: 1 },
            },
          },
        }),
      );

    await openAfterReload(EApiErrorCode.LedgerBusy);
    expect(await screen.findByText('Chưa ghi sổ được bút toán')).toBeInTheDocument();
    await openAfterReload(EApiErrorCode.JournalEntryNotDraft);
    expect(screen.queryByText('Không ghi sổ lại được')).not.toBeInTheDocument();
    expect(screen.queryByText('Chưa ghi sổ được bút toán')).not.toBeInTheDocument();
    // Loading it again was the check that an answer that never came asks for.
    await openAfterReload(null);
    expect(screen.queryByText('Chưa rõ bút toán đã được ghi sổ hay chưa')).not.toBeInTheDocument();
  });

  it.each([
    [
      'posted, with what is left to do',
      200,
      {
        entry: postedJournalEntryFixture,
        notices: [
          {
            code: EJournalNoticeCode.MissingAttachment,
            params: { reasons: [EMissingAttachmentReason.DocumentType] },
          },
        ],
      },
      ['Đã ghi sổ bút toán BT-2027-00001. Bút toán chưa có tệp gốc nên mang nhãn Thiếu tệp'],
    ],
    [
      'refused, of which entry and why',
      422,
      { code: EApiErrorCode.ChiefAccountantMissing },
      [
        `Chưa ghi sổ được bút toán · ${journalEntryDetailFixture.description}`,
        'Mindra chưa khai báo kế toán trưởng. Hãy nhờ quản trị viên tại Hoàn Long khai báo ở màn hình Khai báo pháp nhân rồi ghi sổ',
      ],
    ],
    [
      'refused for more reasons than one',
      422,
      {
        code: EApiErrorCode.JournalEntryPostBlocked,
        details: [1, 2].map((lineNo) => ({
          code: EJournalIssueCode.LineFundSourceRequired,
          severity: EJournalIssueSeverity.Error,
          lineNo,
          params: { accountCode: '1121' },
        })),
      },
      [
        `Chưa ghi sổ được bút toán · ${journalEntryDetailFixture.description}`,
        'Hãy mở lại bút toán và bấm Ghi sổ để xem lý do',
      ],
    ],
    [
      'answered too late',
      504,
      {},
      [
        `Chưa rõ bút toán đã được ghi sổ hay chưa · ${journalEntryDetailFixture.description}`,
        'Máy chủ phản hồi quá lâu. Thao tác có thể đã được thực hiện: hãy kiểm tra lại trước khi thử lần nữa.',
      ],
    ],
  ])(
    'says in a toast that it was %s, to a user who left the page',
    async (_, status, body, [title = '', reason]) => {
      const { promise, resolve } = Promise.withResolvers<undefined>();
      server.use(
        http.post('*/journal-entries/:id/post', async () => {
          await promise;
          return HttpResponse.json(body, { status });
        }),
      );
      const { router } = renderDraft();
      await pressPost();
      await act(async () => router.navigate('/ledger/journal'));
      expect(await screen.findByText('another page')).toBeInTheDocument();

      resolve(undefined);

      await findToast(title);
      if (reason) await findToast(reason);
      expect(router.state.location.pathname).toBe('/ledger/journal');
    },
  );

  it('is posted by the press after the one whose answer never came', async () => {
    server.use(http.post('*/journal-entries/:id/post', () => HttpResponse.error()));
    renderDraft();
    await pressPost();
    expect(await screen.findByText('Chưa rõ bút toán đã được ghi sổ hay chưa')).toBeInTheDocument();
    expect(
      screen.getByText('Không kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.'),
    ).toBeInTheDocument();

    postWith([]);
    await pressPost();

    expect(await screen.findByText('Đã ghi sổ bút toán BT-2027-00001')).toBeInTheDocument();
    expect(screen.queryByText('Chưa rõ bút toán đã được ghi sổ hay chưa')).not.toBeInTheDocument();
  });

  it('says in green why a posted entry lacks its file, with no toast', async () => {
    postWith([
      {
        code: EJournalNoticeCode.MissingAttachment,
        params: { reasons: [EMissingAttachmentReason.DocumentType] },
      },
    ]);
    renderDraft();
    await pressPost();

    expect(await screen.findByText('Đã ghi sổ bút toán BT-2027-00001')).toBeInTheDocument();
    expect(
      screen.getByText('Bút toán chưa có tệp gốc nên mang nhãn Thiếu tệp'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ghi sổ' })).not.toBeInTheDocument();
  });

  it('says no more that the file is missing once the entry has it', async () => {
    postWith([
      {
        code: EJournalNoticeCode.MissingAttachment,
        params: { reasons: [EMissingAttachmentReason.DocumentType] },
      },
    ]);
    const { queryClient } = renderDraft();
    await pressPost();
    const sentence = 'Bút toán chưa có tệp gốc nên mang nhãn Thiếu tệp';
    expect(await screen.findByText(sentence)).toBeInTheDocument();

    const attached = { ...postedJournalEntryDetailFixture, missingAttachmentReasons: [] };
    server.use(http.get('*/journal-entries/:id', () => HttpResponse.json(attached)));
    await act(async () => queryClient.invalidateQueries());

    await waitFor(() => expect(screen.queryByText(sentence)).not.toBeInTheDocument());
  });

  it('keeps on the page that an entry of another partner has the number typed', async () => {
    postWith([
      {
        code: EJournalNoticeCode.DocumentNumberRepeated,
        params: { documentNumber: '00000125', entryNumber: 'BT-2027-00007', cycleKey: '2027' },
      },
    ]);
    renderDraft();
    await pressPost();

    // Once: the green note says it all, no toast beside it.
    expect(await screen.findByText('Đã ghi sổ bút toán BT-2027-00001')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Số chứng từ 00000125 đã được dùng ở bút toán BT-2027-00007 của đối tác khác, trong chu kỳ đánh số năm 2027. Hãy kiểm lại nếu nhập trùng',
      ),
    ).toBeInTheDocument();
  });

  it.each([
    ['cancelled', EJournalEntryStatus.Cancelled],
    ['reversed', EJournalEntryStatus.Reversed],
  ])('says no more that it was posted once the entry is %s', async (_what, status) => {
    postWith([
      {
        code: EJournalNoticeCode.DocumentNumberRepeated,
        params: { documentNumber: '00000125', entryNumber: 'BT-2027-00007', cycleKey: '2027' },
      },
    ]);
    const { queryClient } = renderDraft();
    await pressPost();
    const title = 'Đã ghi sổ bút toán BT-2027-00001';
    expect(await screen.findByText(title)).toBeInTheDocument();

    const entry = { ...postedJournalEntryDetailFixture, status };
    server.use(http.get('*/journal-entries/:id', () => HttpResponse.json(entry)));
    await act(async () => queryClient.invalidateQueries());

    await waitFor(() => expect(screen.queryByText(title)).not.toBeInTheDocument());
  });

  it('says a posting in a toast, with the number that changed', async () => {
    postWith([
      {
        code: EJournalNoticeCode.DocumentNumberReassigned,
        params: { expectedNumber: 'PKT-2027-00015', assignedNumber: 'PKT-2027-00016' },
      },
    ]);
    renderDraft();
    await pressPost();

    expect(
      await screen.findByText(
        'Đã ghi sổ bút toán BT-2027-00001. Số chứng từ là PKT-2027-00016, khác số dự kiến PKT-2027-00015 vì số đó đã được cấp cho bút toán khác',
      ),
    ).toBeInTheDocument();
  });
});
