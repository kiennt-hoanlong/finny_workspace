import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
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

const refusePost = (body: object) =>
  server.use(
    http.post('*/journal-entries/:id/post', () => HttpResponse.json(body, { status: 422 })),
  );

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

  it('says the one reason the server gives without a list', async () => {
    refusePost({ code: EApiErrorCode.ChiefAccountantMissing });
    renderDraft();
    await pressPost();

    expect(await screen.findByText('Chưa ghi sổ được bút toán')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Công ty chưa khai kế toán trưởng. Hãy nhờ quản trị viên khai kế toán trưởng ở phần Công ty.',
      ),
    ).toBeInTheDocument();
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
