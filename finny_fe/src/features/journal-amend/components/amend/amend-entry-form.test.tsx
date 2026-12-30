import {
  EApiErrorCode,
  EExchangeRateType,
  EJournalBlockerCode,
  EJournalEntryAction,
  EJournalEntryStatus,
  EJournalIssueSeverity,
} from '@finny/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { journalEntryAmendPath, journalEntryPath } from '@/features/journal';
import {
  accountingLookupsFixture,
  amendedJournalEntryFixture,
  foreignCashAccountFixture,
  journalAmendCheckFixture,
  journalAmendRefusalFixtures,
  journalEntryDetailFixture,
  lockedJournalAmendCheckFixture,
  orbisReversalDetailFixture,
  renderWithProviders,
  retypeDay,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { AmendEntryForm } from './amend-entry-form';

import type { IJournalAmendCheck, IJournalEntryDetail } from '@finny/shared';
import type { JsonBodyType } from 'msw';

stubModalDialogs();

/** A posted entry the chief accountant may amend. */
const entry: IJournalEntryDetail = {
  ...journalEntryDetailFixture,
  status: EJournalEntryStatus.Posted,
  entryNumber: 'BT-2027-00002',
  documentNumber: 'PKT-2027-00002',
  allowedActions: [EJournalEntryAction.Amend, EJournalEntryAction.Cancel],
};

const AMEND_URL = '*/journal-entries/:id/amend';
const REASON = 'Nhập sai diễn giải theo hợp đồng';

const renderForm = (
  shown: IJournalEntryDetail = entry,
  check: IJournalAmendCheck = journalAmendCheckFixture,
) =>
  renderWithProviders(
    <AmendEntryForm check={check} entry={shown} lookups={accountingLookupsFixture} />,
    { locale: 'vi', route: journalEntryAmendPath(shown.id) },
  );

const answerAmend = (status: number, body: JsonBodyType) => {
  server.use(http.post(AMEND_URL, () => HttpResponse.json(body, { status })));
};

const saveWithReason = async () => {
  await userEvent.type(await screen.findByRole('textbox', { name: 'Lý do' }), REASON);
  await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
};

describe('AmendEntryForm', () => {
  it('opens the entry as posted, its type and number kept (Figma 1475:208508)', async () => {
    renderForm();

    expect(screen.getByRole('heading', { name: 'Sửa bút toán BT-2027-00002' })).toBeVisible();
    expect(await screen.findByRole('textbox', { name: 'Số chứng từ' })).toBeDisabled();
    expect(screen.getByRole('combobox', { name: 'Loại chứng từ' })).toBeDisabled();
    expect(screen.getByRole('link', { name: 'Hủy' })).toHaveAttribute(
      'href',
      journalEntryPath(entry.id),
    );
  });

  it('sends nothing without a reason, and says so (UC 4.5, 3a)', async () => {
    let sent = 0;
    server.use(
      http.post(AMEND_URL, () => {
        sent += 1;
        return HttpResponse.json(amendedJournalEntryFixture);
      }),
    );
    renderForm();

    await userEvent.click(await screen.findByRole('button', { name: 'Lưu' }));

    expect(await screen.findByText('Chưa nhập Lý do. Hãy nhập Lý do')).toBeVisible();
    expect(screen.getByRole('textbox', { name: 'Lý do' })).toHaveAttribute('aria-invalid', 'true');
    expect(sent).toBe(0);
  });

  it('saves on Enter in a box, and asks for the reason as "Lưu" does until it is typed', async () => {
    let sent = 0;
    server.use(
      http.post(AMEND_URL, () => {
        sent += 1;
        return HttpResponse.json(amendedJournalEntryFixture);
      }),
    );
    renderForm();
    const missing = 'Chưa nhập Lý do. Hãy nhập Lý do';
    const reason = await screen.findByRole('textbox', { name: 'Lý do' });

    await userEvent.type(reason, '{Enter}');
    expect(await screen.findByText(missing)).toBeVisible();
    expect(sent).toBe(0);
    await userEvent.type(reason, REASON);
    expect(screen.queryByText(missing)).not.toBeInTheDocument();
    await userEvent.type(reason, '{Enter}');

    await waitFor(() => expect(sent).toBe(1));
  });

  it('cuts a reason pasted past 1.000 characters, and sends none longer (MSG-CHUNG-20, 21)', async () => {
    let sent = 0;
    server.use(
      http.post(AMEND_URL, () => {
        sent += 1;
        return HttpResponse.json(amendedJournalEntryFixture);
      }),
    );
    renderForm();
    const reason = await screen.findByRole('textbox', { name: 'Lý do' });

    await userEvent.click(reason);
    await userEvent.paste('a'.repeat(1200));

    expect(
      await screen.findByText('Lý do tối đa 1.000 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại'),
    ).toBeVisible();
    expect(reason).toHaveValue('a'.repeat(1000));

    fireEvent.change(reason, { target: { value: 'a'.repeat(1001) } });
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    expect(await screen.findByText('Lý do tối đa 1.000 ký tự. Hãy rút gọn')).toBeVisible();
    expect(sent).toBe(0);
  });

  it('says a missing reason with what is wrong with the entry, not after it', async () => {
    renderForm();
    const description = await screen.findByRole('textbox', { name: 'Diễn giải' });

    fireEvent.change(description, { target: { value: 'a'.repeat(256) } });
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    expect(await screen.findByText('Diễn giải tối đa 255 ký tự. Hãy rút gọn')).toBeVisible();
    expect(await screen.findByText('Chưa nhập Lý do. Hãy nhập Lý do')).toBeVisible();
  });

  it('sends the entry without its type and number, with the reason, then opens it again', async () => {
    let body: unknown = null;
    server.use(
      http.post(AMEND_URL, async ({ request }) => {
        body = await request.json();
        const notExported = { ...amendedJournalEntryFixture.entry, needsMisaReexport: false };
        return HttpResponse.json({ ...amendedJournalEntryFixture, entry: notExported });
      }),
    );
    const { router } = renderForm();

    await saveWithReason();

    expect(await screen.findByText('Đã sửa bút toán BT-2027-00002')).toBeVisible();
    await waitFor(() => expect(router.state.location.pathname).toBe(journalEntryPath(entry.id)));
    expect(body).toMatchObject({ version: entry.version, reason: REASON });
    expect(body).toHaveProperty('entry.postingDate', entry.postingDate);
    expect(body).not.toHaveProperty('entry.documentTypeId');
    expect(body).not.toHaveProperty('entry.documentNumber');
    expect(body).not.toHaveProperty('entry.expectedDocumentNumber');
  });

  it('asks for the "Ghi sổ" rate without the entry being amended (QT-15)', async () => {
    const asked: string[] = [];
    server.use(
      http.get('*/accounts', () => HttpResponse.json([foreignCashAccountFixture])),
      http.get('*/journal-entries/book-rate', ({ request }) => {
        asked.push(new URL(request.url).search);
        return HttpResponse.json({
          rate: '25400.000000',
          foreignBalance: '2000.00',
          balance: 50_800_000,
        });
      }),
    );
    const { id, code, name } = foreignCashAccountFixture;
    const paidInDollars = {
      account: { id, code, name },
      credit: 2_500_000,
      foreignAmount: '100.00',
      rateType: EExchangeRateType.Book,
      fundSource: { id: 'cs-vcb02', code: 'VCB02', name: 'Vietcombank USD' },
    };
    renderForm({
      ...entry,
      currencyCode: 'USD',
      lines: entry.lines.map((line) => (line.credit > 0 ? { ...line, ...paidInDollars } : line)),
    });

    expect(
      await screen.findByText('Nguồn tiền Vietcombank USD còn 2.000,00 USD và 50.800.000 đ'),
    ).toBeInTheDocument();
    const postingDate = screen.getByRole('textbox', { name: 'Ngày hạch toán' });
    await userEvent.clear(postingDate);
    await userEvent.type(postingDate, '20/01/2027');

    await waitFor(() =>
      expect(asked).toEqual(
        [entry.postingDate, '2027-01-20'].map(
          (day) => `?fundSourceId=cs-vcb02&postingDate=${day}&excludeEntryId=${entry.id}`,
        ),
      ),
    );
  });

  it('says the entry must be exported to MISA again (UC 4.5, 6a)', async () => {
    const reexport = { ...amendedJournalEntryFixture.entry, needsMisaReexport: true };
    answerAmend(200, { ...amendedJournalEntryFixture, entry: reexport });
    renderForm();

    await saveWithReason();

    expect(
      await screen.findByText(
        'Đã sửa bút toán BT-2027-00002. Bút toán đã xuất sang MISA nên được đánh dấu Cần xuất lại',
      ),
    ).toBeVisible();
  });

  it('says nothing was changed (UC 4.5, 3b)', async () => {
    const { status, body } = journalAmendRefusalFixtures.noChange;
    answerAmend(status, body);
    renderForm();

    await saveWithReason();

    expect(
      await screen.findByText('Bút toán chưa có thay đổi nào. Hãy sửa nội dung rồi bấm Lưu'),
    ).toBeVisible();
  });

  it.each([
    [
      'someone else changed the entry (4b)',
      journalAmendRefusalFixtures.changed,
      'Bút toán BT-2027-00005 đã được Lê Minh Châu, Kế toán trưởng, đổi lúc 10:10 20/01/2027. Hãy tải lại trang để xem bản mới nhất',
    ],
    [
      'the user changed it in another tab (4b)',
      journalAmendRefusalFixtures.changedByYou,
      'Bạn vừa đổi bút toán BT-2027-00005 ở thẻ trình duyệt khác lúc 10:10 20/01/2027. Hãy tải lại trang để xem bản mới nhất',
    ],
    [
      'the write failed half-way (5a)',
      { status: 500, body: { code: EApiErrorCode.Internal } },
      'Sửa bút toán không thành công, dữ liệu chưa thay đổi. Hãy thử lại',
    ],
    [
      'the log could not be written (FIN-21 E1)',
      { status: 500, body: { code: EApiErrorCode.AuditLogWriteFailed } },
      'Không ghi được nhật ký nên thao tác chưa được thực hiện. Hãy thử lại',
    ],
    [
      'the connection was lost (MSG-CHUNG-34)',
      null,
      'Không kết nối được tới Finny. Dữ liệu chưa được lưu. Hãy kiểm tra mạng rồi bấm Lưu lại',
    ],
  ])('says once that %s, and keeps what was typed', async (_case, refusal, text) => {
    if (refusal) answerAmend(refusal.status, refusal.body);
    else server.use(http.post(AMEND_URL, () => HttpResponse.error()));
    renderForm();

    await saveWithReason();

    expect(await screen.findAllByText(text)).toHaveLength(1);
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(screen.getByRole('textbox', { name: 'Lý do' })).toHaveValue(REASON);
  });

  it('marks what is wrong with the entry on the form, and says nothing above it', async () => {
    const { status, body } = journalAmendRefusalFixtures.postBlocked;
    answerAmend(status, body);
    renderForm();

    await saveWithReason();

    expect(
      await screen.findByText('Dòng 2: tài khoản 1121 bắt buộc có nguồn tiền. Hãy chọn nguồn tiền'),
    ).toBeVisible();
    expect(screen.queryByText(/dữ liệu chưa thay đổi/)).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Lý do' })).toHaveValue(REASON);
  });

  it('says every date the entry cannot take under its box, and keeps the form (4c, 4d)', async () => {
    const severity = EJournalIssueSeverity.Error;
    answerAmend(422, {
      code: EApiErrorCode.JournalEntryPostBlocked,
      details: [
        {
          code: EJournalBlockerCode.PostingDateOtherFiscalYear,
          severity,
          field: 'postingDate',
          params: { fiscalYear: 2027, date: '2026-12-31' },
        },
        {
          code: EJournalBlockerCode.DocumentDateOtherCycle,
          severity,
          field: 'documentDate',
          params: { cycleKey: '2027', date: '2026-12-31', documentNumber: 'PKT-2027-00002' },
        },
      ],
    });
    renderForm();

    await saveWithReason();

    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: 'Ngày hạch toán' })).toHaveAccessibleDescription(
        'Ngày hạch toán 31/12/2026 thuộc năm tài chính khác với bút toán. Hãy hủy bút toán rồi lập bút toán mới',
      ),
    );
    expect(screen.getByRole('textbox', { name: 'Ngày chứng từ' })).toHaveAccessibleDescription(
      'Ngày chứng từ 31/12/2026 khác chu kỳ đánh số của số chứng từ PKT-2027-00002. Hãy hủy bút toán rồi lập bút toán mới',
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Lý do' })).toHaveValue(REASON);
  });

  it('says in the lock box that the period was locked meanwhile, and keeps the form', async () => {
    const { status, body } = journalAmendRefusalFixtures.amendBlocked;
    answerAmend(status, body);
    const { router } = renderForm();

    await saveWithReason();

    const dialog = await screen.findByRole('dialog', { name: 'Chưa sửa được bút toán' });
    expect(dialog).toHaveTextContent('Kỳ 01/2027 đã khóa nên không sửa được bút toán.');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Đóng' }));
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(router.state.location.pathname).toBe(journalEntryAmendPath(entry.id));
    expect(screen.getByRole('textbox', { name: 'Lý do' })).toHaveValue(REASON);
  });

  it('says why in the lock box when the entry may not be amended, then goes back', async () => {
    const { router } = renderForm(entry, lockedJournalAmendCheckFixture);

    const dialog = await screen.findByRole('dialog', { name: 'Chưa sửa được bút toán' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Đóng' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(journalEntryPath(entry.id)));
  });
});

describe('AmendEntryForm of a reversal (UC 4.5)', () => {
  /** BT-2027-00006, of 25/01/2027, with the file of its basis. */
  const reversal = orbisReversalDetailFixture;

  /** Opened by its address, so past the question it asks then. */
  const openForm = async () => {
    renderForm(reversal);
    await userEvent.click(await screen.findByRole('button', { name: 'Vẫn sửa' }));
  };

  const keepSent = () => {
    const sent: unknown[] = [];
    server.use(
      http.post(AMEND_URL, async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json(amendedJournalEntryFixture);
      }),
    );
    return sent;
  };

  it('asks first when it is opened by its address, and goes back on "Không" (1d)', async () => {
    const { router } = renderForm(reversal);

    const dialog = await screen.findByRole('dialog', { name: 'Bút toán đảo' });
    expect(dialog).toHaveTextContent(
      'BT-2027-00006 là bút toán đảo của BT-2027-00005. Bạn vẫn muốn sửa?',
    );
    expect(screen.queryByRole('textbox', { name: 'Lý do' })).not.toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Không' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(journalEntryPath(reversal.id)));
  });

  it('says why it may not be amended before it asks anything', async () => {
    renderForm(reversal, lockedJournalAmendCheckFixture);

    expect(await screen.findByRole('dialog', { name: 'Chưa sửa được bút toán' })).toBeVisible();
    expect(screen.queryByRole('dialog', { name: 'Bút toán đảo' })).not.toBeInTheDocument();
  });

  it('dates its document the day it is posted on, and lets no one else do it', async () => {
    const sent = keepSent();
    // Another date may move a due date: the save reads where each account takes it from.
    server.use(http.get('*/accounts', () => HttpResponse.json([])));
    await openForm();
    const documentDate = screen.getByRole('textbox', { name: 'Ngày chứng từ' });
    expect(documentDate).toBeDisabled();
    expect(documentDate).toHaveValue('25/01/2027');

    await retypeDay(screen.getByRole('textbox', { name: 'Ngày hạch toán' }), '28/01/2027');
    expect(documentDate).toHaveValue('28/01/2027');
    await saveWithReason();

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({
      entry: { postingDate: '2027-01-28', documentDate: '2027-01-28' },
    });
  });

  it('says under the posting date that it is before the original (4e, 1k)', async () => {
    answerAmend(422, {
      code: EApiErrorCode.JournalEntryPostBlocked,
      details: [
        {
          code: EJournalBlockerCode.ReversalDateBeforeOriginal,
          severity: EJournalIssueSeverity.Error,
          field: 'postingDate',
          params: { originalDate: '2027-01-15' },
        },
      ],
    });
    await openForm();

    await saveWithReason();

    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: 'Ngày hạch toán' })).toHaveAccessibleDescription(
        'Ngày hạch toán của bút toán đảo không được trước ngày hạch toán của bút toán gốc 15/01/2027. Hãy chọn lại ngày',
      ),
    );
  });

  it('is saved with one file at least, the basis it was made on (1i)', async () => {
    const missing = 'Chưa đính kèm Tệp căn cứ. Hãy đính kèm tệp căn cứ';
    const sent = keepSent();
    await openForm();
    await userEvent.click(
      screen.getByRole('button', { name: 'Bỏ tệp bien-ban-thanh-ly-orbis.pdf' }),
    );
    expect(screen.queryByText(missing)).not.toBeInTheDocument();

    await saveWithReason();
    expect(await screen.findByText(missing)).toBeVisible();
    const choose = screen.getByRole('button', { name: 'Chọn tệp' });
    expect(choose).toHaveAccessibleDescription(missing);
    // What any other entry is told, that it may go without a file, is not so here.
    expect(screen.queryByText(/Thiếu tệp thì/)).not.toBeInTheDocument();
    expect(sent).toEqual([]);

    await userEvent.upload(
      screen.getByLabelText<HTMLInputElement>('Chọn tệp', { selector: 'input' }),
      new File(['%PDF'], 'phu-luc-thanh-ly.pdf'),
    );
    await screen.findByRole('button', { name: /^Bỏ tệp/ });
    expect(screen.queryByText(missing)).not.toBeInTheDocument();
    expect(choose).not.toHaveAccessibleDescription();
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => expect(sent).toHaveLength(1));
  });
});
