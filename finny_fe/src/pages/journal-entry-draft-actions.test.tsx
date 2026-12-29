import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  ECompanyRole,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EJournalNoticeCode,
  EMissingAttachmentReason,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import {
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

    expect(
      await screen.findByText('Chưa ghi sổ được bút toán. Sửa các lỗi sau rồi ghi sổ lại:'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Dòng 2: tài khoản 1121 bắt buộc có nguồn tiền. Hãy chọn nguồn tiền'),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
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
    const pairOf = (label: string) => screen.getByText(label).parentElement;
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
    [
      'may have been carried out',
      504,
      {},
      'Máy chủ phản hồi quá lâu. Thao tác có thể đã được thực hiện: hãy kiểm tra lại trước khi thử lần nữa.',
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

  it('is posted by the press after the one whose answer never came', async () => {
    server.use(http.post('*/journal-entries/:id/post', () => HttpResponse.error()));
    renderDraft();
    await pressPost();
    expect(
      await screen.findByText('Không kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.'),
    ).toBeInTheDocument();

    postWith([]);
    await pressPost();

    expect(await screen.findByText('Đã ghi sổ bút toán BT-2027-00001')).toBeInTheDocument();
    expect(screen.queryByText('Chưa ghi sổ được bút toán')).not.toBeInTheDocument();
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
