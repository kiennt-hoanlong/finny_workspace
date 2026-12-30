import {
  composePermissionCode,
  EAuditModule,
  EJournalEntryAction,
  EJournalNoticeCode,
  EPermissionAction,
  IDEMPOTENCY_KEY_HEADER,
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
  journalAmendRefusalFixtures,
  journalEntryAttachmentsFixture,
  journalHistoryFixture,
  lockedJournalAmendCheckFixture,
  mindraFixture,
  orbisJournalEntryDetailFixture,
  orbisReversalDetailFixture,
  renderWithProviders,
  retypeDay,
  reversedJournalEntryFixture,
  reversedOrbisJournalEntryDetailFixture,
  server,
  signInWith,
  stubModalDialogs,
} from '@/test-utils';

import { AmendJournalEntryPage } from './amend-journal-entry-page';
import { JournalEntryPage } from './journal-entry-page';

import type { IJournalAmendCheck, IJournalEntryDetail } from '@finny/shared';
import type { JsonBodyType } from 'msw';

stubModalDialogs();

const FIN13 = [EPermissionAction.View, EPermissionAction.Post, EPermissionAction.AmendPosted].map(
  (action) => composePermissionCode(EAuditModule.Fin13, action),
);
const { id } = orbisJournalEntryDetailFixture;
const ENTRY_PATH = `/ledger/entries/${id}`;

/** Long enough for the page to show the entry read again before the rest is read. */
const SLOW_MS = 100;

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
    </Routes>,
    { locale: 'vi', route },
  );
};

/** Opens "Ghi đảo" on the page of the entry, fills it in and sends it; the dialog. */
const sendReversal = async (): Promise<HTMLElement> => {
  await userEvent.click(await screen.findByRole('button', { name: 'Ghi đảo (quy định bắt buộc)' }));
  const dialog = await screen.findByRole('dialog', { name: 'Ghi đảo bút toán BT-2027-00005' });
  await retypeDay(within(dialog).getByLabelText('Ngày hạch toán'), '25/01/2027');
  await userEvent.type(within(dialog).getByLabelText('Căn cứ quy định'), 'Chuẩn mực số 14');
  await userEvent.upload(
    within(dialog).getByLabelText<HTMLInputElement>('Chọn tệp', { selector: 'input' }),
    new File(['%PDF'], 'bien-ban-thanh-ly-orbis.pdf'),
  );
  await within(dialog).findByRole('button', { name: /^Bỏ tệp/ });
  await userEvent.click(within(dialog).getByRole('button', { name: 'Ghi đảo' }));
  return dialog;
};

/** Types the reason of "Hủy bút toán" on the page of the entry and sends it; the dialog. */
const sendCancellation = async (): Promise<HTMLElement> => {
  await userEvent.click(await screen.findByRole('button', { name: 'Hủy bút toán' }));
  const dialog = await screen.findByRole('dialog', { name: 'Hủy bút toán' });
  await userEvent.type(within(dialog).getByRole('textbox', { name: 'Lý do' }), 'Hợp đồng hủy');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy bút toán' }));
  return dialog;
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

    await sendCancellation();

    expect(await screen.findByText('Đã hủy bút toán BT-2027-00005')).toBeVisible();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    // UC 4.7, 9f: it is only printed and duplicated.
    expect(await screen.findByRole('link', { name: 'Nhân bản' })).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Lập lại bút toán đúng' })).not.toBeInTheDocument();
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
      await screen.findByRole('textbox', { name: 'Lý do' }),
      'Ghi sai diễn giải',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    expect(await screen.findByText(/^Đã sửa bút toán BT-2027-00005/)).toBeVisible();
    await waitFor(() => expect(router.state.location.pathname).toBe(ENTRY_PATH));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('says on the page of the entry that a cash line lost its split (QT-78)', async () => {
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

    await userEvent.type(await screen.findByRole('textbox', { name: 'Lý do' }), 'Sai số tiền');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    expect(await screen.findByText('Hãy xem lại chỉ tiêu lưu chuyển tiền')).toBeVisible();
    expect(
      screen.getByText(
        'Số tiền của dòng tiền đã đổi nên phần chia chỉ tiêu đã bỏ. Hãy chia lại ở khung Lưu chuyển tiền',
      ),
    ).toBeVisible();
  });

  it('leads nowhere on "Vẫn sửa" once another page was opened while the server was asked', async () => {
    const reversal = orbisReversalDetailFixture;
    let asked = 0;
    server.use(
      http.get(`*/journal-entries/${reversal.id}`, () => HttpResponse.json(reversal)),
      http.get(`*/journal-entries/${id}`, () => HttpResponse.json(orbisJournalEntryDetailFixture)),
      http.get('*/journal-entries/:id/amend-check', async () => {
        asked += 1;
        if (asked > 1) await delay('infinite');
        return HttpResponse.json(journalAmendCheckFixture);
      }),
    );
    const { router } = renderAt(`/ledger/entries/${reversal.id}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Sửa' }));
    const dialog = await screen.findByRole('dialog', { name: 'Bút toán đảo' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Vẫn sửa' }));
    await waitFor(() => expect(asked).toBe(2));

    await userEvent.click(screen.getByRole('link', { name: 'BT-2027-00005' }));

    // Only the original has this button: its page is the one on screen.
    expect(
      await screen.findByRole('button', { name: 'Ghi đảo (quy định bắt buộc)' }),
    ).toBeVisible();
    expect(router.state.location.pathname).toBe(ENTRY_PATH);
  });

  it('sends the version the form was filled from, though the entry was read again since', async () => {
    const { version } = orbisJournalEntryDetailFixture;
    const { changed } = journalAmendRefusalFixtures;
    const changedElsewhere = serveEntry(() => ({
      entry: { ...orbisJournalEntryDetailFixture, version: version + 1 },
      check: journalAmendCheckFixture,
    }));
    let body: unknown = null;
    server.use(
      http.post('*/journal-entries/:id/amend', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(changed.body, { status: changed.status });
      }),
    );
    const { queryClient } = renderAt(`${ENTRY_PATH}/amend`);
    await userEvent.type(await screen.findByRole('textbox', { name: 'Lý do' }), 'Sai số tiền');

    changedElsewhere();
    await queryClient.refetchQueries({ queryKey: journalEntryKeys.detail(id) });
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    expect(await screen.findByText(/^Bút toán BT-2027-00005 đã được Lê Minh Châu/)).toBeVisible();
    expect(body).toMatchObject({ version });
  });

  it('keeps what was typed when the entry may no longer be amended: "Lưu" is what says it', async () => {
    const reversedElsewhere = serveEntry(() => ({
      entry: reversedOrbisJournalEntryDetailFixture,
      check: lockedJournalAmendCheckFixture,
    }));
    const { router, queryClient } = renderAt(`${ENTRY_PATH}/amend`);
    await userEvent.type(await screen.findByRole('textbox', { name: 'Lý do' }), 'Sai số tiền');

    reversedElsewhere();
    await queryClient.refetchQueries({ queryKey: journalEntryKeys.all });

    expect(queryClient.getQueryData(journalEntryKeys.detail(id))).toMatchObject({
      allowedActions: reversedOrbisJournalEntryDetailFixture.allowedActions,
    });
    expect(screen.getByRole('textbox', { name: 'Lý do' })).toHaveValue('Sai số tiền');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`${ENTRY_PATH}/amend`);
  });

  it('shows the original, now reversed, after "Ghi đảo" (UC 4.5, bước 3)', async () => {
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
    const { router } = renderAt(ENTRY_PATH);

    await sendReversal();

    expect(
      await screen.findByText('Đã đảo bút toán BT-2027-00005 bằng bút toán BT-2027-00006'),
    ).toBeVisible();
    expect(await screen.findByText('Bút toán này đã bị đảo bởi BT-2027-00006')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Mở bút toán đảo' })).toHaveAttribute(
      'href',
      '/ledger/entries/je-2027-00006',
    );
    // BA-Q-100: what is left to do with it, and none of the three corrections.
    expect(screen.getByRole('link', { name: 'Nhân bản' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Lập lại bút toán đúng' })).toBeVisible();
    ['Sửa', 'Hủy bút toán', 'Ghi đảo (quy định bắt buộc)'].forEach((name) => {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    });
    expect(router.state.location.pathname).toBe(ENTRY_PATH);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps "Ghi đảo" open on what was typed when someone reversed the entry first (4b)', async () => {
    const { version } = orbisJournalEntryDetailFixture;
    const { changed } = journalAmendRefusalFixtures;
    const reversedElsewhere = serveEntry(() => ({
      entry: reversedOrbisJournalEntryDetailFixture,
      check: lockedJournalAmendCheckFixture,
    }));
    const versions: number[] = [];
    server.use(
      http.post<never, { version: number }>(
        '*/journal-entries/:id/reversal',
        async ({ request }) => {
          versions.push((await request.json()).version);
          reversedElsewhere();
          return HttpResponse.json(changed.body, { status: changed.status });
        },
      ),
    );
    renderAt(ENTRY_PATH);

    const dialog = await sendReversal();
    const refused = /^Bút toán BT-2027-00005 đã được Lê Minh Châu, Kế toán trưởng, đổi lúc/;
    expect(await within(dialog).findByText(refused)).toBeVisible();
    // The page behind shows what the other user did; the dialog does not take its version for its own.
    expect(await screen.findByText('Bút toán này đã bị đảo bởi BT-2027-00006')).toBeVisible();
    expect(within(dialog).getByLabelText('Căn cứ quy định')).toHaveValue('Chuẩn mực số 14');

    await userEvent.click(within(dialog).getByRole('button', { name: 'Ghi đảo' }));
    await waitFor(() => expect(versions).toEqual([version, version]));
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

  it('opens the form of a reversal on "Vẫn sửa", which is not asked again (UC 4.5, 1d)', async () => {
    const reversal = orbisReversalDetailFixture;
    const reversalPath = `/ledger/entries/${reversal.id}`;
    server.use(http.get(`*/journal-entries/${reversal.id}`, () => HttpResponse.json(reversal)));
    const { router } = renderAt(reversalPath);

    await userEvent.click(await screen.findByRole('button', { name: 'Sửa' }));
    const dialog = await screen.findByRole('dialog', { name: 'Bút toán đảo' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Vẫn sửa' }));

    expect(await screen.findByRole('textbox', { name: 'Lý do' })).toBeVisible();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`${reversalPath}/amend`);
  });

  it('fills the form of a reversal with the entry as it is on "Vẫn sửa", not as it was asked', async () => {
    const asked = orbisReversalDetailFixture;
    const changed = {
      ...asked,
      version: asked.version + 1,
      description: 'Đảo BT-2027-00005: diễn giải sửa ở máy khác',
    };
    let entry = asked;
    const sent: unknown[] = [];
    server.use(
      http.get(`*/journal-entries/${asked.id}`, () => HttpResponse.json(entry)),
      http.post('*/journal-entries/:id/amend', async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json(amendedJournalEntryFixture);
      }),
    );
    const { queryClient } = renderAt(`/ledger/entries/${asked.id}/amend`);
    const dialog = await screen.findByRole('dialog', { name: 'Bút toán đảo' });

    entry = changed;
    await queryClient.refetchQueries({ queryKey: journalEntryKeys.detail(asked.id) });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Vẫn sửa' }));

    expect(await screen.findByRole('textbox', { name: 'Diễn giải' })).toHaveValue(
      changed.description,
    );
    await userEvent.type(screen.getByRole('textbox', { name: 'Lý do' }), 'Thiếu phụ lục');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({
      version: changed.version,
      entry: { description: changed.description },
    });
  });
});

/**
 * The write goes through but its answer is lost on the way, so the page reads the entry again as the
 * write left it. The server answers the same request the second time as it did the first.
 */
describe('UF-2 pressed again once its answer was lost (FIN-01 mục 6 dòng 7)', () => {
  const LOST =
    'Không kết nối được tới Finny. Dữ liệu chưa được lưu. Hãy kiểm tra mạng rồi bấm Lưu lại';

  const loseFirstAnswer = (action: string, written: () => void, answer: JsonBodyType) => {
    const sent: { body: unknown; key: string | null }[] = [];
    server.use(
      http.post(`*/journal-entries/:id/${action}`, async ({ request }) => {
        const key = request.headers.get(IDEMPOTENCY_KEY_HEADER);
        sent.push({ body: await request.json(), key });
        if (sent.length > 1) return HttpResponse.json(answer);
        written();
        return HttpResponse.error();
      }),
    );
    return sent;
  };

  const expectSentTwice = (sent: unknown[]): void => {
    expect(sent).toHaveLength(2);
    expect(sent[1]).toEqual(sent[0]);
  };

  it('sends the same amendment, and says that it is done', async () => {
    const { version } = amendedJournalEntryFixture.entry;
    const written = serveEntry(() => ({
      entry: amendedJournalEntryFixture.entry,
      check: journalAmendCheckFixture,
    }));
    const sent = loseFirstAnswer('amend', written, amendedJournalEntryFixture);
    const { router, queryClient } = renderAt(`${ENTRY_PATH}/amend`);
    await userEvent.type(await screen.findByRole('textbox', { name: 'Lý do' }), 'Sai diễn giải');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    expect(await screen.findByText(LOST)).toBeVisible();
    await waitFor(() =>
      expect(queryClient.getQueryData(journalEntryKeys.detail(id))).toMatchObject({ version }),
    );

    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    expect(await screen.findByText(/^Đã sửa bút toán BT-2027-00005/)).toBeVisible();
    await waitFor(() => expect(router.state.location.pathname).toBe(ENTRY_PATH));
    expectSentTwice(sent);
  });

  it('sends the same cancellation, though the page shows the entry cancelled', async () => {
    const written = serveEntry(() => ({
      entry: cancelledJournalEntryDetailFixture,
      check: lockedJournalAmendCheckFixture,
    }));
    const sent = loseFirstAnswer('cancel', written, cancelledJournalEntryDetailFixture);
    renderAt(ENTRY_PATH);
    const dialog = await sendCancellation();
    expect(await within(dialog).findByText(LOST)).toBeVisible();
    expect(await screen.findByText('Bút toán đã hủy, không thể hiện trên sổ')).toBeVisible();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy bút toán' }));

    expect(await screen.findByText('Đã hủy bút toán BT-2027-00005')).toBeVisible();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expectSentTwice(sent);
  });

  it('sends the same cancellation of a reversal, though the page shows it cancelled (1d)', async () => {
    const reversal = orbisReversalDetailFixture;
    const { status, version, cancelledBy, cancelledAt } = cancelledJournalEntryDetailFixture;
    const cancelled = {
      ...reversal,
      status,
      version,
      cancelledBy,
      cancelledAt,
      allowedActions: [],
    };
    let entry: IJournalEntryDetail = reversal;
    server.use(http.get(`*/journal-entries/${reversal.id}`, () => HttpResponse.json(entry)));
    const written = (): void => {
      entry = cancelled;
    };
    const sent = loseFirstAnswer('cancel', written, cancelled);
    renderAt(`/ledger/entries/${reversal.id}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Hủy bút toán' }));
    const dialog = await screen.findByRole('dialog', { name: 'Bút toán đảo' });
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Lý do' }), 'Đảo nhầm');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Vẫn hủy' }));
    expect(await within(dialog).findByText(LOST)).toBeVisible();
    expect(await screen.findByText('Bút toán đã hủy, không thể hiện trên sổ')).toBeVisible();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Vẫn hủy' }));

    expect(await screen.findByText('Đã hủy bút toán BT-2027-00006')).toBeVisible();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expectSentTwice(sent);
  });

  it('sends the same reversal under its key, though the page shows the entry reversed', async () => {
    const written = serveEntry(() => ({
      entry: reversedOrbisJournalEntryDetailFixture,
      check: lockedJournalAmendCheckFixture,
    }));
    const sent = loseFirstAnswer('reversal', written, reversedJournalEntryFixture);
    renderAt(ENTRY_PATH);
    const dialog = await sendReversal();
    expect(await within(dialog).findByText(LOST)).toBeVisible();
    expect(await screen.findByText('Bút toán này đã bị đảo bởi BT-2027-00006')).toBeVisible();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Ghi đảo' }));

    expect(
      await screen.findByText('Đã đảo bút toán BT-2027-00005 bằng bút toán BT-2027-00006'),
    ).toBeVisible();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expectSentTwice(sent);
    expect(sent[0]?.key).not.toBeNull();
  });
});
