import { EApiErrorCode, IDEMPOTENCY_KEY_HEADER } from '@finny/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';

import { journalEntryPath } from '@/features/journal';
import {
  expectDayRefused,
  journalAmendRefusalFixtures,
  nextDocumentNumberFixture,
  orbisJournalEntryDetailFixture,
  renderWithProviders,
  retypeDay,
  reversedJournalEntryFixture,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { ReverseEntryDialog } from './reverse-entry-dialog';

import type { IReverseJournalEntryInput } from '@finny/shared';
import type { JsonBodyType } from 'msw';

stubModalDialogs();

/** Posted on 15/01/2027, in the open January of 2027. */
const entry = orbisJournalEntryDetailFixture;
const REVERSAL_URL = '*/journal-entries/:id/reversal';
const BASIS = 'Biên bản thanh lý hợp đồng tư vấn với Orbis';

const DATE_MISSING = 'Chưa nhập Ngày hạch toán. Hãy nhập Ngày hạch toán';
const BASIS_MISSING = 'Chưa nhập Căn cứ quy định. Hãy nhập Căn cứ quy định';
const FILES_MISSING = 'Chưa đính kèm Tệp căn cứ. Hãy đính kèm tệp căn cứ';

const openDialog = () => {
  const onClose = vi.fn();
  renderWithProviders(
    <ReverseEntryDialog
      entry={entry}
      onClose={onClose}
      postingDateRange={{ from: '2027-01-15', to: '2027-01-31' }}
    />,
    { locale: 'vi', route: journalEntryPath(entry.id) },
  );
  return { onClose };
};

const dateBox = (): HTMLElement => screen.getByLabelText('Ngày hạch toán');
const basisBox = (): HTMLElement => screen.getByLabelText('Căn cứ quy định');

const chooseFile = async (): Promise<void> => {
  await userEvent.upload(
    screen.getByLabelText<HTMLInputElement>('Chọn tệp', { selector: 'input' }),
    new File(['%PDF'], 'bien-ban-thanh-ly-orbis.pdf'),
  );
  await screen.findByRole('button', { name: /^Bỏ tệp/ });
};

const fill = async (date = '25/01/2027'): Promise<void> => {
  await retypeDay(dateBox(), date);
  await userEvent.type(basisBox(), BASIS);
  await chooseFile();
};

const press = async (): Promise<void> =>
  userEvent.click(screen.getByRole('button', { name: 'Ghi đảo' }));

interface ISentReversal {
  body: IReverseJournalEntryInput;
  key: string | null;
}

/** The answer never comes: the connection drops. */
const DROPPED = 'dropped';

/** Keeps what route 3.4 receives, and answers it: with the reversal made, unless told otherwise. */
const answerReversal = (
  ...refusals: ({ status: number; body: JsonBodyType } | typeof DROPPED)[]
) => {
  const sent: ISentReversal[] = [];
  server.use(
    http.post<never, IReverseJournalEntryInput>(REVERSAL_URL, async ({ request }) => {
      sent.push({
        body: await request.json(),
        key: request.headers.get(IDEMPOTENCY_KEY_HEADER),
      });
      const refusal = refusals[sent.length - 1];
      if (refusal === DROPPED) return HttpResponse.error();
      return refusal
        ? HttpResponse.json(refusal.body, { status: refusal.status })
        : HttpResponse.json(reversedJournalEntryFixture, { status: 201 });
    }),
  );
  return sent;
};

/** What the user typed is still there after a refusal, and the dialog can be sent again. */
const expectKept = (): void => {
  expect(dateBox()).toHaveValue('25/01/2027');
  expect(basisBox()).toHaveValue(BASIS);
  expect(screen.getByRole('button', { name: /^Bỏ tệp/ })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Ghi đảo' })).toBeEnabled();
};

describe('ReverseEntryDialog', () => {
  it('opens with no date and the one reason there is, in the order of the spec (UC 4.5)', () => {
    openDialog();

    const dialog = screen.getByRole('dialog', { name: 'Ghi đảo bút toán BT-2027-00005' });
    expect(dialog).toHaveTextContent('ghi sổ ngay. Bút toán BT-2027-00005 chuyển sang Đã bị đảo.');
    expect(dateBox()).toHaveValue('');
    expect(screen.getByRole('combobox', { name: 'Lý do' })).toHaveTextContent(
      'Quy định bắt buộc phải đảo',
    );
    expect(basisBox()).toHaveValue('');
    expect(screen.queryByLabelText('Số chứng từ')).not.toBeInTheDocument();
    const labels = within(dialog).getAllByText(
      /^(Ngày hạch toán|Lý do|Căn cứ quy định|Tệp căn cứ)$/,
    );
    expect(labels.map((label) => label.textContent)).toEqual([
      'Ngày hạch toán',
      'Lý do',
      'Căn cứ quy định',
      'Tệp căn cứ',
    ]);
  });

  it('says everything that is missing at once, and sends nothing (1h, 1i, 1j)', async () => {
    const sent = answerReversal();
    openDialog();

    await press();

    expect(await screen.findByText(DATE_MISSING)).toBeVisible();
    expect(screen.getByText(BASIS_MISSING)).toBeVisible();
    expect(screen.getByText(FILES_MISSING)).toBeVisible();
    expect(dateBox()).toHaveAttribute('aria-invalid', 'true');
    expect(basisBox()).toHaveAttribute('aria-invalid', 'true');
    // The files are no single box: what is missing is said of the group that holds them.
    expect(screen.getByRole('group', { name: 'Tệp căn cứ' })).toHaveAccessibleDescription(
      FILES_MISSING,
    );
    expect(dateBox()).toHaveFocus();
    expect(sent).toEqual([]);
  });

  it('still asks for the files when the rest is filled in (1i)', async () => {
    const sent = answerReversal();
    openDialog();
    await retypeDay(dateBox(), '25/01/2027');
    await userEvent.type(basisBox(), BASIS);

    await press();

    expect(await screen.findByText(FILES_MISSING)).toBeVisible();
    expect(screen.queryByText(DATE_MISSING)).not.toBeInTheDocument();
    expect(sent).toEqual([]);

    await chooseFile();
    expect(screen.queryByText(FILES_MISSING)).not.toBeInTheDocument();
  });

  it('refuses a date before the original, and takes its very day (1k)', async () => {
    const sent = answerReversal();
    openDialog();
    await fill('14/01/2027');

    await press();

    expect(
      await screen.findByText(
        'Ngày hạch toán của bút toán đảo không được trước ngày hạch toán của bút toán gốc 15/01/2027. Hãy chọn lại ngày',
      ),
    ).toBeVisible();
    expect(sent).toEqual([]);

    await retypeDay(dateBox(), '15/01/2027');
    await press();
    await waitFor(() => expect(sent.map(({ body }) => body.postingDate)).toEqual(['2027-01-15']));
  });

  it('refuses a date that does not exist, asking no number for it (MSG-CHUNG-16)', async () => {
    const sent = answerReversal();
    const asked: string[] = [];
    server.use(
      http.get('*/journal-entries/next-document-number', ({ request }) => {
        asked.push(new URL(request.url).searchParams.get('documentDate') ?? '');
        return HttpResponse.json(nextDocumentNumberFixture);
      }),
    );
    openDialog();
    await fill('31/06/2027');

    await press();

    await expectDayRefused(dateBox(), 'Ngày hạch toán', '31/06/2027');
    expect(screen.queryByText(DATE_MISSING)).not.toBeInTheDocument();
    expect(sent).toEqual([]);
    expect(asked.filter((day) => day.includes('/'))).toEqual([]);
  });

  it('takes 20 files, and says so when one more is chosen', async () => {
    openDialog();

    await userEvent.upload(
      screen.getByLabelText<HTMLInputElement>('Chọn tệp', { selector: 'input' }),
      Array.from({ length: 21 }, (_, index) => new File(['%PDF'], `can-cu-${index}.pdf`)),
    );

    expect(
      await screen.findByText(
        'Mỗi lần ghi đảo chỉ gắn tối đa 20 tệp căn cứ. Hãy bỏ bớt một tệp bằng nút Bỏ tệp rồi chọn lại',
      ),
    ).toBeVisible();
  });

  it('no longer asks for a file while the one just chosen is on its way (1i)', async () => {
    server.use(
      http.post('*/journal-entries/attachments/upload', async () => {
        await delay('infinite');
      }),
    );
    openDialog();
    await press();
    expect(await screen.findByText(FILES_MISSING)).toBeVisible();

    await userEvent.upload(
      screen.getByLabelText<HTMLInputElement>('Chọn tệp', { selector: 'input' }),
      new File(['%PDF'], 'bien-ban-thanh-ly-orbis.pdf'),
    );

    expect(await screen.findByText('Đang tải lên…')).toBeVisible();
    expect(screen.queryByText(FILES_MISSING)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ghi đảo' })).toBeDisabled();
  });

  it('cuts a basis of more than 1.000 characters, and says so (MSG-CHUNG-20)', async () => {
    openDialog();

    await userEvent.click(basisBox());
    await userEvent.paste('x'.repeat(1200));

    // The note comes on the task after the paste.
    expect(
      await screen.findByText(
        'Căn cứ quy định tối đa 1.000 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại',
      ),
    ).toBeVisible();
    expect(basisBox()).toHaveValue('x'.repeat(1000));
  });

  it('sends the reversal once, names both entries and closes', async () => {
    const sent = answerReversal();
    const { onClose } = openDialog();
    await fill();

    await press();

    expect(
      await screen.findByText('Đã đảo bút toán BT-2027-00005 bằng bút toán BT-2027-00006'),
    ).toBeVisible();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(sent).toEqual([
      {
        body: {
          version: entry.version,
          postingDate: '2027-01-25',
          reversalBasis: BASIS,
          basisFileIds: ['sf-1'],
        },
        key: expect.stringMatching(/\S/),
      },
    ]);
  });

  it('cannot be sent twice nor closed while it runs', async () => {
    server.use(
      http.post(REVERSAL_URL, async () => {
        await delay('infinite');
        return HttpResponse.json(reversedJournalEntryFixture, { status: 201 });
      }),
    );
    const { onClose } = openDialog();
    await fill();

    await press();

    expect(await screen.findByRole('button', { name: 'Đang ghi đảo…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Không' })).toBeDisabled();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('closes on "Không" and sends nothing', async () => {
    const sent = answerReversal();
    const { onClose } = openDialog();
    await fill();

    await userEvent.click(screen.getByRole('button', { name: 'Không' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(sent).toEqual([]);
  });
});

describe('ReverseEntryDialog, refused by the server', () => {
  it('says under each box what is wrong with it', async () => {
    const fieldErrors = [
      { field: 'reversalBasis', code: EApiErrorCode.FieldTooLong, mentions: ['1000'] },
      { field: 'basisFileIds', code: EApiErrorCode.FieldRequired, mentions: [] },
    ];
    answerReversal({ status: 400, body: { code: EApiErrorCode.FieldsRejected, fieldErrors } });
    openDialog();
    await fill();

    await press();

    expect(
      await screen.findByText('Căn cứ quy định tối đa 1.000 ký tự. Hãy rút gọn'),
    ).toBeVisible();
    expect(screen.getByText(FILES_MISSING)).toBeVisible();
    expect(screen.queryByText('Chưa ghi đảo được bút toán')).not.toBeInTheDocument();
    expectKept();
  });

  it.each([
    [
      'a period that is not open (3a)',
      journalAmendRefusalFixtures.reversalDateNotOpen,
      'Kỳ 12/2026 đã khóa. Hãy chọn ngày hạch toán thuộc kỳ đang mở',
    ],
    [
      'another year than the one the reversal must be in (QT-24.1)',
      journalAmendRefusalFixtures.reversalDateOtherYear,
      'Ngày hạch toán của bút toán đảo phải thuộc năm 2027 vì năm này chưa phát hành báo cáo tài chính. Hãy chọn lại ngày',
    ],
  ])('says under the date that it is in %s', async (_case, refusal, text) => {
    answerReversal(refusal);
    openDialog();
    await fill();

    await press();

    expect(await screen.findByText(text)).toBeVisible();
    expect(dateBox()).toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByText('Chưa ghi đảo được bút toán')).not.toBeInTheDocument();
    expectKept();
  });

  it('takes back what the server said of a box once the box is changed', async () => {
    answerReversal(journalAmendRefusalFixtures.reversalDateNotOpen);
    openDialog();
    await fill();
    await press();
    expect(await screen.findByText(/^Kỳ 12\/2026 đã khóa/)).toBeVisible();

    await retypeDay(dateBox(), '28/01/2027');

    expect(screen.queryByText(/^Kỳ 12\/2026 đã khóa/)).not.toBeInTheDocument();
    expect(dateBox()).not.toHaveAttribute('aria-invalid', 'true');
  });

  it.each([
    [
      'someone else changed the entry first (4b)',
      journalAmendRefusalFixtures.changed,
      'Bút toán BT-2027-00005 đã được Lê Minh Châu, Kế toán trưởng, đổi lúc 10:10 20/01/2027. Hãy tải lại trang để xem bản mới nhất',
    ],
    [
      'the last open period was locked after the check (1f)',
      journalAmendRefusalFixtures.reversalYearLocked,
      'Năm 2026 không còn kỳ đang mở. Hãy nhờ Kế toán trưởng mở lại kỳ 12/2026',
    ],
    [
      'it failed half-way (5a)',
      { status: 500, body: { code: EApiErrorCode.Internal } },
      'Ghi đảo không thành công, dữ liệu chưa thay đổi. Hãy thử lại',
    ],
    [
      'the log could not be written (FIN-21 E1)',
      { status: 500, body: { code: EApiErrorCode.AuditLogWriteFailed } },
      'Không ghi được nhật ký nên thao tác chưa được thực hiện. Hãy thử lại',
    ],
    [
      'the server took too long, and may have made it',
      { status: 504, body: { code: EApiErrorCode.UpstreamUnavailable } },
      'Máy chủ phản hồi quá lâu. Thao tác có thể đã được thực hiện: hãy kiểm tra lại trước khi thử lần nữa.',
    ],
    [
      'the connection was lost (MSG-CHUNG-34)',
      DROPPED,
      'Không kết nối được tới Finny. Dữ liệu chưa được lưu. Hãy kiểm tra mạng rồi bấm Lưu lại',
    ],
    [
      'the books were busy (5a)',
      { status: 409, body: { code: EApiErrorCode.LedgerBusy } },
      'Ghi đảo không thành công, dữ liệu chưa thay đổi. Hãy thử lại',
    ],
  ] as const)('stays open with what was typed when %s', async (_case, refusal, text) => {
    answerReversal(refusal);
    const { onClose } = openDialog();
    await fill();

    await press();

    expect(await screen.findByRole('alert')).toHaveTextContent(text);
    expectKept();
    // The keyboard goes on from the button that sent it.
    await waitFor(() => expect(screen.getByRole('button', { name: 'Ghi đảo' })).toHaveFocus());
    expect(onClose).not.toHaveBeenCalled();
  });

  it.each([
    ['failed half-way (5a)', { status: 500, body: { code: EApiErrorCode.Internal } }],
    ['lost its answer (FIN-01 mục 6 dòng 7)', DROPPED],
  ] as const)(
    'sends the same reversal under the same key after one that %s',
    async (_case, end) => {
      const sent = answerReversal(end);
      const { onClose } = openDialog();
      await fill();

      await press();
      await screen.findByRole('alert');
      await press();

      await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
      expect(sent).toHaveLength(2);
      expect(sent[1]).toEqual(sent[0]);
    },
  );
});

describe('ReverseEntryDialog, when no numbering rule is in force on the date (M-19)', () => {
  const withoutRule = () => {
    server.use(
      http.get('*/journal-entries/next-document-number', () =>
        HttpResponse.json({ ...nextDocumentNumberFixture, number: null }),
      ),
    );
  };

  it('asks for the document number, and sends it', async () => {
    withoutRule();
    const sent = answerReversal();
    openDialog();
    await fill();
    const numberBox = await screen.findByLabelText('Số chứng từ');

    await press();
    expect(
      await screen.findByText('Ngày này chưa có quy tắc đánh số. Hãy nhập Số chứng từ'),
    ).toBeVisible();
    expect(sent).toEqual([]);

    await userEvent.type(numberBox, 'PKT-TAY-01');
    await press();
    await waitFor(() =>
      expect(sent.map(({ body }) => body.documentNumber)).toEqual(['PKT-TAY-01']),
    );
  });

  it('says under the box that the number is taken, quoting it', async () => {
    withoutRule();
    answerReversal(journalAmendRefusalFixtures.reversalNumberTaken);
    openDialog();
    await fill();
    await userEvent.type(await screen.findByLabelText('Số chứng từ'), 'PKT-TAY-01');

    await press();

    expect(await screen.findByText(/PKT-TAY-01/)).toBeVisible();
    expect(screen.getByLabelText('Số chứng từ')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByText('Chưa ghi đảo được bút toán')).not.toBeInTheDocument();
  });

  it('asks for it when only the server knows that the rule is gone, and keeps what is typed', async () => {
    const fieldErrors = [
      { field: 'documentNumber', code: EApiErrorCode.FieldRequired, mentions: [] },
    ];
    const sent = answerReversal(
      { status: 400, body: { code: EApiErrorCode.FieldsRejected, fieldErrors } },
      { status: 500, body: { code: EApiErrorCode.Internal } },
    );
    const { onClose } = openDialog();
    await fill();
    expect(screen.queryByLabelText('Số chứng từ')).not.toBeInTheDocument();

    await press();

    const numberBox = await screen.findByLabelText('Số chứng từ');
    expect(numberBox).toHaveAttribute('aria-invalid', 'true');
    expect(
      screen.getByText('Ngày này chưa có quy tắc đánh số. Hãy nhập Số chứng từ'),
    ).toBeVisible();

    // Sent, then failed: the box is still there with its number, and so is the next press.
    await userEvent.type(numberBox, 'PKT-TAY-01');
    await press();
    expect(await screen.findByRole('alert')).toHaveTextContent('Ghi đảo không thành công');
    expect(numberBox).toBeInTheDocument();
    expect(numberBox).toHaveValue('PKT-TAY-01');
    await press();

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(sent.map(({ body }) => body.documentNumber)).toEqual([
      undefined,
      'PKT-TAY-01',
      'PKT-TAY-01',
    ]);
    expect(sent[2]?.key).toBe(sent[1]?.key);
  });
});
