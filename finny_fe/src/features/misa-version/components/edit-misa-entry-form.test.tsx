import { useState } from 'react';

import {
  EApiErrorCode,
  EDocumentNumberSource,
  EJournalIssueCode,
  EJournalIssueSeverity,
} from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { misaEntryEditPath, misaEntryPath } from '@/features/journal';
import {
  accountingLookupsFixture,
  contractAttachmentFixture,
  editedMisaEntryDetailFixture,
  findToast,
  makeAccount,
  mindraFixture,
  misaEntryDetailFixture,
  outdatedMisaEntryDetailFixture,
  renderWithProviders,
  server,
  signInWith,
  stubModalDialogs,
} from '@/test-utils';

import { EditMisaEntryForm } from './edit-misa-entry-form';

import type { IJournalIssue, IMisaEntryDetail } from '@finny/shared';
import type { JsonBodyType } from 'msw';

const MISA_URL = '*/journal-entries/:id/misa-version';
const LIST = '/ledger/journal?version=MISA&page=2';
const STATE = { misaList: LIST };
const ACCOUNTS = [
  makeAccount({ id: 'acc-6427', code: '6427', name: 'Chi phí dịch vụ mua ngoài' }),
  makeAccount({ id: 'acc-1121', code: '1121', name: 'Tiền gửi ngân hàng VND' }),
];

const formOf = (detail: IMisaEntryDetail) => (
  <main>
    <EditMisaEntryForm detail={detail} lookups={accountingLookupsFixture} />
  </main>
);

/** The page reads the entry again under the open form, as coming back to the window does. */
const ReadAgain = ({ first, then }: { first: IMisaEntryDetail; then: IMisaEntryDetail }) => {
  const [detail, setDetail] = useState(first);
  return (
    <>
      <button onClick={() => setDetail(then)} type="button">
        read again
      </button>
      {formOf(detail)}
    </>
  );
};

const renderForm = async (
  detail: IMisaEntryDetail = misaEntryDetailFixture,
  readAgain: IMisaEntryDetail = detail,
) => {
  signInWith([], mindraFixture);
  server.use(http.get('*/accounts', () => HttpResponse.json(ACCOUNTS)));
  const app = renderWithProviders(<ReadAgain first={detail} then={readAgain} />, { locale: 'vi' });
  await act(async () => app.router.navigate(misaEntryEditPath(detail.entry.id), { state: STATE }));
  return app;
};

/** The bodies sent by "Lưu", each answered with `body`. */
const answerSave = (body: JsonBodyType, status = 200) => {
  const sent: unknown[] = [];
  server.use(
    http.put(MISA_URL, async ({ request }) => {
      sent.push(await request.json());
      return HttpResponse.json(body, { status });
    }),
  );
  return sent;
};

const refuse = (status: number, code: EApiErrorCode, over: object = {}) =>
  answerSave({ code, message: 'refused', ...over }, status);

const box = (name: string): HTMLElement => screen.getByRole('textbox', { name });

const typeOver = async (name: string, text: string): Promise<void> => {
  await userEvent.clear(box(name));
  await userEvent.type(box(name), text);
};

const save = async (): Promise<void> =>
  userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

beforeAll(() => {
  stubModalDialogs();
  Element.prototype.scrollIntoView = vi.fn();
});

describe('EditMisaEntryForm (UC 4.18 bước 3)', () => {
  it('opens the entry as the MISA version has it, its document free to change', async () => {
    await renderForm({
      ...editedMisaEntryDetailFixture,
      entry: {
        ...editedMisaEntryDetailFixture.entry,
        documentNumberSource: EDocumentNumberSource.System,
      },
    });

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Sửa bút toán BT-2027-00001 ở version MISA',
      }),
    ).toBeInTheDocument();
    expect(box('Số chứng từ')).toHaveValue('PKT-2027-00001');
    expect(box('Số chứng từ')).toBeEnabled();
    expect(screen.getByRole('combobox', { name: 'Loại chứng từ' })).toBeEnabled();
    expect(box('Diễn giải')).toHaveValue('Thuê văn phòng tháng 1');
    const lines = within(screen.getByRole('table', { name: 'Các dòng Nợ Có' }));
    expect(lines.getByText('6422')).toBeInTheDocument();
  });

  it('asks for no reason, and offers nothing the MISA version does not have', async () => {
    const asked: string[] = [];
    const record = ({ request }: { request: Request }): void => {
      asked.push(new URL(request.url).pathname);
    };
    server.events.on('request:start', record);
    onTestFinished(() => server.events.removeListener('request:start', record));
    await renderForm();
    await waitFor(() => expect(asked.some((path) => path.endsWith('/validate'))).toBe(true));

    const ofOriginal = [/Lý do/, 'Dùng số hệ thống', 'Số dự kiến, sửa được', /Gợi ý/, /Dòng tiền/];
    expect(ofOriginal.filter((text) => screen.queryByText(text) !== null)).toEqual([]);
    expect(asked.filter((path) => /next-document-number|posting-suggestions/.test(path))).toEqual(
      [],
    );
  });

  it('keeps an emptied document number empty: no sequence gives one here', async () => {
    const sent = answerSave(editedMisaEntryDetailFixture);
    await renderForm();

    await userEvent.clear(box('Số chứng từ'));
    expect(box('Số chứng từ')).toHaveValue('');
    await save();

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ entry: { documentNumber: null } });
  });

  it('sends the whole content with what the form was filled from, then opens the entry', async () => {
    const sent = answerSave(editedMisaEntryDetailFixture);
    const { router } = await renderForm({
      ...misaEntryDetailFixture,
      version: 4,
      originalChanges: 2,
      entry: { ...misaEntryDetailFixture.entry, attachments: [contractAttachmentFixture] },
    });

    await typeOver('Số chứng từ', 'HD-0021');
    await typeOver('Diễn giải', 'Thuê văn phòng tháng 1/2027');
    await save();

    await findToast('Đã sửa bút toán BT-2027-00001 ở version MISA');
    await waitFor(() => expect(router.state.location.pathname).toBe(misaEntryPath('je-1')));
    expect(router.state.location.state).toEqual(STATE);
    const [body] = sent as [{ entry: Record<string, unknown> }];
    expect(body).toMatchObject({
      version: 4,
      originalChanges: 2,
      entry: {
        postingDate: '2027-01-12',
        documentDate: '2027-01-12',
        documentTypeId: 'dt-pkt',
        documentNumber: 'HD-0021',
        description: 'Thuê văn phòng tháng 1/2027',
        currencyCode: 'VND',
        inputMode: 'LINE',
        lines: [
          { accountId: 'acc-6427', debit: 30_000_000, credit: 0 },
          { accountId: 'acc-1121', debit: 0, credit: 30_000_000 },
        ],
        attachments: [{ storedFileId: contractAttachmentFixture.storedFileId }],
      },
    });
    expect(Object.keys(body.entry).toSorted()).toEqual([
      'attachments',
      'currencyCode',
      'description',
      'documentDate',
      'documentNumber',
      'documentTypeId',
      'inputMode',
      'lines',
      'postingDate',
    ]);
  });

  it('is saved by Enter in a box too (FIN-01 mục 6 dòng 19 f)', async () => {
    const sent = answerSave(editedMisaEntryDetailFixture);
    await renderForm();

    await userEvent.type(box('Diễn giải'), ' quý 1{Enter}');

    await findToast('Đã sửa bút toán BT-2027-00001 ở version MISA');
    expect(sent).toHaveLength(1);
  });

  it('leads back to the entry, and to the list it was opened from', async () => {
    const { router } = await renderForm();

    await userEvent.click(screen.getByRole('link', { name: 'Hủy' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(misaEntryPath('je-1')));
    expect(router.state.location.state).toEqual(STATE);
  });

  it('leads to the entry when it may not be edited: the two versions are to be compared first', async () => {
    const { router } = await renderForm(outdatedMisaEntryDetailFixture);

    await waitFor(() => expect(router.state.location.pathname).toBe(misaEntryPath('je-1')));
    expect(router.state.location.state).toEqual(STATE);
  });

  it('stays with what is typed when the original changes meanwhile, though it may not be edited then', async () => {
    const { router } = await renderForm(
      editedMisaEntryDetailFixture,
      outdatedMisaEntryDetailFixture,
    );
    await typeOver('Diễn giải', 'Thuê văn phòng quý 1');

    await userEvent.click(screen.getByRole('button', { name: 'read again' }));

    expect(box('Diễn giải')).toHaveValue('Thuê văn phòng quý 1');
    expect(router.state.location.pathname).toBe(misaEntryEditPath('je-1'));
  });
});

describe('"Lưu" refused in the MISA version (UC 4.18, 4a to 5a)', () => {
  it('says all that is wrong at once, by its box and its line', async () => {
    const issues: IJournalIssue[] = [
      {
        code: EJournalIssueCode.PostingDateOutsidePeriod,
        severity: EJournalIssueSeverity.Error,
        field: 'postingDate',
        params: { period: '2027-01', from: '2027-01-01', to: '2027-01-31' },
      },
      {
        code: EJournalIssueCode.EntryUnbalanced,
        severity: EJournalIssueSeverity.Error,
        params: { difference: 3_000_000 },
      },
      {
        code: EJournalIssueCode.LineFundSourceRequired,
        severity: EJournalIssueSeverity.Error,
        lineNo: 2,
        field: 'fundSourceId',
        params: { accountCode: '1121' },
      },
    ];
    refuse(422, EApiErrorCode.JournalEntryPostBlocked, { details: issues });
    const { router } = await renderForm();
    await typeOver('Diễn giải', 'Thuê văn phòng quý 1');

    await save();

    expect(
      await screen.findByText(
        'Ngày hạch toán phải thuộc kỳ 01/2027. Hãy chọn ngày từ 01/01/2027 đến 31/01/2027',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Tổng Nợ và tổng Có chưa bằng nhau, lệch 3.000.000. Hãy sửa số tiền các dòng',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Dòng 2: tài khoản 1121 bắt buộc có nguồn tiền. Hãy chọn nguồn tiền'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Chưa sửa được bút toán')).not.toBeInTheDocument();
    expect(box('Diễn giải')).toHaveValue('Thuê văn phòng quý 1');
    expect(router.state.location.pathname).toBe(misaEntryEditPath('je-1'));
  });

  it.each<[name: string, status: number, code: EApiErrorCode, mentions: string[], text: string]>([
    [
      'nothing was changed',
      422,
      EApiErrorCode.JournalEntryNoChange,
      [],
      'Bút toán chưa có thay đổi nào. Hãy sửa nội dung rồi bấm Lưu',
    ],
    [
      '4d, someone else changed the entry first',
      409,
      EApiErrorCode.MisaEntryChanged,
      ['BT-2027-00001', 'Lê Minh Châu', 'CHIEF_ACCOUNTANT', '2027-01-28T02:15:00.000Z'],
      'Bút toán BT-2027-00001 đã được Lê Minh Châu, Kế toán trưởng, đổi lúc 09:15 28/01/2027. Hãy tải lại trang để xem bản mới nhất',
    ],
    [
      '5a, the server failed midway',
      500,
      EApiErrorCode.Internal,
      [],
      'Sửa bút toán không thành công, dữ liệu chưa thay đổi. Hãy thử lại',
    ],
  ])('says it above the form, which keeps what was typed: %s', async (...row) => {
    const [, status, code, mentions, text] = row;
    refuse(status, code, { mentions });
    const { router } = await renderForm();
    await typeOver('Diễn giải', 'Thuê văn phòng quý 1');

    await save();

    const notice = (await screen.findByText('Chưa sửa được bút toán')).parentElement;
    expect(notice).toHaveTextContent(text);
    expect(screen.queryByText('Chưa lưu được bút toán')).not.toBeInTheDocument();
    expect(box('Diễn giải')).toHaveValue('Thuê văn phòng quý 1');
    expect(router.state.location.pathname).toBe(misaEntryEditPath('je-1'));
  });

  it('sends the same again after an answer that never came, and is told of the first save', async () => {
    const sent: unknown[] = [];
    server.use(
      http.put(MISA_URL, async ({ request }) => {
        sent.push(await request.json());
        return sent.length === 1
          ? HttpResponse.error()
          : HttpResponse.json(editedMisaEntryDetailFixture);
      }),
    );
    const { router } = await renderForm(misaEntryDetailFixture, editedMisaEntryDetailFixture);
    await typeOver('Diễn giải', 'Thuê văn phòng quý 1');

    await save();
    await screen.findByText(
      'Không kết nối được tới Finny. Dữ liệu chưa được lưu. Hãy kiểm tra mạng rồi bấm Lưu lại',
    );
    await userEvent.click(screen.getByRole('button', { name: 'read again' }));
    await save();

    await findToast('Đã sửa bút toán BT-2027-00001 ở version MISA');
    expect(sent).toHaveLength(2);
    expect(sent[1]).toEqual(sent[0]);
    await waitFor(() => expect(router.state.location.pathname).toBe(misaEntryPath('je-1')));
  });

  it('saves over what it was filled from, not what was read again since (4d)', async () => {
    const sent = refuse(409, EApiErrorCode.MisaEntryChangedByYou, {
      mentions: ['BT-2027-00001', '2027-01-28T02:15:00.000Z'],
    });
    await renderForm(misaEntryDetailFixture, editedMisaEntryDetailFixture);
    await typeOver('Diễn giải', 'Thuê văn phòng quý 1');

    await userEvent.click(screen.getByRole('button', { name: 'read again' }));
    await save();

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ version: misaEntryDetailFixture.version });
    expect(box('Diễn giải')).toHaveValue('Thuê văn phòng quý 1');
  });
});
