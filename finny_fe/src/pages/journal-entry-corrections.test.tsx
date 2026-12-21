import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EJournalEntryAction,
  EJournalNoticeCode,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import { journalEntryKeys } from '@/features/journal';
import {
  amendedJournalEntryFixture,
  cancelledJournalEntryDetailFixture,
  contractAttachmentFixture,
  journalAmendCheckFixture,
  journalEntryAttachmentsFixture,
  journalHistoryFixture,
  lockedJournalAmendCheckFixture,
  mindraFixture,
  orbisJournalEntryDetailFixture,
  renderWithProviders,
  reversedJournalEntryFixture,
  reversedOrbisJournalEntryDetailFixture,
  server,
  signInWith,
  stubModalDialogs,
} from '@/test-utils';

import { AmendJournalEntryPage } from './amend-journal-entry-page';
import { JournalEntryPage } from './journal-entry-page';
import { ReverseJournalEntryPage } from './reverse-journal-entry-page';

import type { IJournalAmendCheck, IJournalEntryDetail } from '@finny/shared';

stubModalDialogs();

const FIN13 = [EPermissionAction.View, EPermissionAction.Post, EPermissionAction.AmendPosted].map(
  (action) => composePermissionCode(EAuditModule.Fin13, action),
);
const { id } = orbisJournalEntryDetailFixture;
const ENTRY_PATH = `/ledger/entries/${id}`;

/** Long enough for the page to show the entry read again before the rest is read. */
const SLOW_MS = 300;

/**
 * The entry and route 3.1 as the server gives them: once the write goes through, `after` returns
 * the entry as the write left it, which no longer allows what the page was opened for. The check
 * and the history then answer late, as a real server may: the entry read again reaches the page
 * while the write still waits for them (the case UF-1 met on the real backend).
 */
const serveEntry = (after: () => { entry: IJournalEntryDetail; check: IJournalAmendCheck }) => {
  let entry = orbisJournalEntryDetailFixture;
  let check = journalAmendCheckFixture;
  let isWritten = false;
  const late = async (): Promise<void> => {
    if (isWritten) await delay(SLOW_MS);
  };
  server.use(
    http.get(`*/journal-entries/${id}`, () => HttpResponse.json(entry)),
    http.get(`*/journal-entries/${id}/amend-check`, async () => {
      await late();
      return HttpResponse.json(check);
    }),
    http.get(`*/journal-entries/${id}/history`, async () => {
      await late();
      return HttpResponse.json(journalHistoryFixture);
    }),
  );
  return () => {
    ({ entry, check } = after());
    isWritten = true;
  };
};

const renderAt = (route: string) => {
  signInWith(FIN13, mindraFixture);
  return renderWithProviders(
    <Routes>
      <Route element={<JournalEntryPage />} path="ledger/entries/:entryId" />
      <Route element={<AmendJournalEntryPage />} path="ledger/entries/:entryId/amend" />
      <Route element={<ReverseJournalEntryPage />} path="ledger/entries/:entryId/reverse" />
    </Routes>,
    { locale: 'vi', route },
  );
};

describe('UF-2 once the entry read again has changed', () => {
  it('says the entry is cancelled, though it now allows nothing of the dialog', async () => {
    const written = serveEntry(() => ({
      entry: cancelledJournalEntryDetailFixture,
      check: lockedJournalAmendCheckFixture,
    }));
    server.use(
      http.post('*/journal-entries/:id/cancel', () => {
        written();
        return HttpResponse.json(cancelledJournalEntryDetailFixture);
      }),
    );
    renderAt(ENTRY_PATH);

    await userEvent.click(await screen.findByRole('button', { name: 'Hủy bút toán' }));
    const dialog = await screen.findByRole('dialog', { name: 'Hủy bút toán' });
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Lý do' }), 'Hợp đồng hủy');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy bút toán' }));

    expect(await screen.findByText('Đã hủy bút toán BT-2027-00005')).toBeVisible();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Lập lại bút toán đúng' })).toBeVisible();
  });

  it('opens the entry again after an amendment that took "Sửa" away', async () => {
    const written = serveEntry(() => ({
      entry: { ...amendedJournalEntryFixture.entry, allowedActions: [EJournalEntryAction.Print] },
      check: lockedJournalAmendCheckFixture,
    }));
    server.use(
      http.post('*/journal-entries/:id/amend', () => {
        written();
        return HttpResponse.json(amendedJournalEntryFixture);
      }),
    );
    const { router } = renderAt(`${ENTRY_PATH}/amend`);

    await userEvent.type(
      await screen.findByRole('textbox', { name: 'Lý do sửa' }),
      'Ghi sai diễn giải',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    expect(await screen.findByText(/^Đã sửa bút toán BT-2027-00005/)).toBeVisible();
    await waitFor(() => expect(router.state.location.pathname).toBe(ENTRY_PATH));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('says on the page of the entry which line lost its cash flow split (chốt 6a A7)', async () => {
    const written = serveEntry(() => ({
      entry: amendedJournalEntryFixture.entry,
      check: journalAmendCheckFixture,
    }));
    const notices = [{ code: EJournalNoticeCode.CashFlowSplitReset, lineNo: 2 }];
    server.use(
      http.post('*/journal-entries/:id/amend', () => {
        written();
        return HttpResponse.json({ ...amendedJournalEntryFixture, notices });
      }),
    );
    renderAt(`${ENTRY_PATH}/amend`);

    await userEvent.type(await screen.findByRole('textbox', { name: 'Lý do sửa' }), 'Sai số tiền');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    expect(await screen.findByText('Hãy xem lại chỉ tiêu lưu chuyển tiền')).toBeVisible();
    expect(
      screen.getByText(/^Dòng 2 đổi số tiền, tài khoản hoặc đối tác đối ứng nên các phần chia/),
    ).toBeVisible();
  });

  it('sends the version the form was filled from, though the entry was read again since', async () => {
    const { version } = orbisJournalEntryDetailFixture;
    const changedElsewhere = serveEntry(() => ({
      entry: { ...orbisJournalEntryDetailFixture, version: version + 1 },
      check: journalAmendCheckFixture,
    }));
    let body: unknown = null;
    server.use(
      http.post('*/journal-entries/:id/amend', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ code: EApiErrorCode.JournalEntryStale }, { status: 409 });
      }),
    );
    const { queryClient } = renderAt(`${ENTRY_PATH}/amend`);
    await userEvent.type(await screen.findByRole('textbox', { name: 'Lý do sửa' }), 'Sai số tiền');

    changedElsewhere();
    await queryClient.refetchQueries({ queryKey: journalEntryKeys.detail(id) });
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    expect(
      await screen.findByText('Bút toán vừa được người khác sửa. Hãy tải lại rồi sửa'),
    ).toBeVisible();
    expect(body).toMatchObject({ version });
  });

  it('opens the original, now reversed, after the reversal', async () => {
    const written = serveEntry(() => ({
      entry: reversedOrbisJournalEntryDetailFixture,
      check: lockedJournalAmendCheckFixture,
    }));
    server.use(
      http.post('*/journal-entries/:id/reversal', () => {
        written();
        return HttpResponse.json(reversedJournalEntryFixture);
      }),
    );
    const { router } = renderAt(`${ENTRY_PATH}/reverse`);

    await userEvent.type(await screen.findByLabelText('Căn cứ quy định'), 'Chuẩn mực số 14');
    await userEvent.upload(
      screen.getByLabelText<HTMLInputElement>('Chọn tệp', { selector: 'input' }),
      new File(['%PDF'], 'bien-ban-thanh-ly-orbis.pdf'),
    );
    await screen.findByRole('button', { name: /^Bỏ tệp/ });
    await userEvent.click(screen.getByRole('button', { name: 'Ghi sổ bút toán đảo' }));

    expect(
      await screen.findByText('Đã đảo bút toán BT-2027-00005 bằng bút toán BT-2027-00006'),
    ).toBeVisible();
    await waitFor(() => expect(router.state.location.pathname).toBe(ENTRY_PATH));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('says the files are attached, though the entry read again no longer allows it', async () => {
    const withFile = {
      ...orbisJournalEntryDetailFixture,
      attachments: [contractAttachmentFixture],
      allowedActions: [EJournalEntryAction.Print],
    };
    const written = serveEntry(() => ({ entry: withFile, check: lockedJournalAmendCheckFixture }));
    server.use(
      http.post('*/journal-entries/:id/attachments', () => {
        written();
        return HttpResponse.json(journalEntryAttachmentsFixture);
      }),
    );
    renderAt(ENTRY_PATH);

    await userEvent.click(await screen.findByRole('button', { name: 'Đính kèm tệp' }));
    const dialog = await screen.findByRole('dialog', { name: 'Đính kèm tệp' });
    await userEvent.upload(
      within(dialog).getByLabelText<HTMLInputElement>('Chọn tệp', { selector: 'input' }),
      new File(['%PDF'], 'hop-dong-thue-2027.pdf'),
    );
    await within(dialog).findByRole('button', { name: /^Bỏ tệp/ });
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Lý do' }), 'Bổ sung');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Đính kèm' }));

    expect(await screen.findByText('Đã đính kèm tệp vào bút toán BT-2027-00005')).toBeVisible();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.queryByRole('button', { name: 'Đính kèm tệp' })).not.toBeInTheDocument();
  });
});
