import {
  EApiErrorCode,
  EBooksVersion,
  EExchangeRateType,
  EJournalEntryKind,
  EJournalEntryRelation,
  EJournalEntryStatus,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  findToast,
  journalEntryDetailFixture,
  journalEntryPrintFixture,
  mindraFixture,
  postedJournalEntryDetailFixture,
  renderWithProviders,
  server,
  signInWith,
} from '@/test-utils';

import { EntryPrintButton } from './entry-print';

import type { IJournalEntryDetail, IJournalEntryLine } from '@finny/shared';

const PRINTS_URL = '*/api/backend/journal-entries/:id/prints';
const [RENT, BANK] = postedJournalEntryDetailFixture.lines as [
  IJournalEntryLine,
  IJournalEntryLine,
];
const SONG_HONG = { id: 'pt-150', code: 'DT00150', name: 'Công ty Sông Hồng' };

const stubPrint = () => vi.spyOn(window, 'print').mockImplementation(() => undefined);

/** Prints `entry`, and gives what the server was asked for. */
const printEntry = async (
  entry: IJournalEntryDetail,
  version?: EBooksVersion,
): Promise<{ asked: unknown[]; table: HTMLElement }> => {
  const asked: unknown[] = [];
  server.use(
    http.post(PRINTS_URL, async ({ params, request }) => {
      asked.push([params.id, await request.json()]);
      return HttpResponse.json({ ...journalEntryPrintFixture, entry });
    }),
  );
  renderWithProviders(<EntryPrintButton entryId={entry.id} version={version} />, { locale: 'vi' });
  await userEvent.click(await screen.findByRole('button', { name: 'In phiếu kế toán' }));
  return { asked, table: await screen.findByRole('table') };
};

const rowsOf = (table: HTMLElement): (string | null)[][] =>
  within(table)
    .getAllByRole('row')
    .map((row) => [...row.children].map((cell) => cell.textContent));

/** Those of `texts` the paper does not have. */
const missingOf = (texts: string[]): string[] => texts.filter((text) => !screen.queryByText(text));

describe('EntryPrintButton (UC 4.2 bước 10, UC 4.7 bước 9)', () => {
  beforeEach(() => {
    signInWith([], mindraFixture);
  });

  it('prints a posted entry with who made and posted it, its lines and two places to sign (Figma 3424:604307)', async () => {
    const print = stubPrint();
    const { asked, table } = await printEntry(postedJournalEntryDetailFixture);

    expect(asked).toEqual([['je-1', { version: EBooksVersion.Original }]]);
    expect(screen.getByRole('heading', { name: 'Phiếu kế toán' })).toBeInTheDocument();
    expect(
      missingOf([
        'Pháp nhân: Mindra',
        'Mẫu: Phiếu kế toán',
        'Người in: Trần Thị Bình',
        'In lúc 31/01/2027 17:00',
        'Số PKT-2027-00001 · Ngày 12/01/2027',
        'Số bút toán: BT-2027-00001',
        'Ngày hạch toán: 12/01/2027',
        'Diễn giải: Thuê văn phòng tháng 1',
        'Người lập: Trần Thị Bình · Người sửa sau cùng: —',
        'Người ghi sổ: Trần Thị Bình · Thời điểm ghi sổ: 12/01/2027 09:20',
        'Người lập',
        'Kế toán trưởng',
      ]),
    ).toEqual([]);
    expect(rowsOf(table)).toEqual([
      ['Tài khoản', 'Diễn giải dòng', 'Đối tượng', 'Nợ', 'Có'],
      ['6427', 'Thuê văn phòng tháng 1 · Phòng Kế toán', '', '30.000.000', ''],
      ['1121', 'Thuê văn phòng tháng 1 · Vietcombank 0071 000 123', '', '', '30.000.000'],
      ['', 'Tổng', '', '30.000.000', '30.000.000'],
    ]);
    expect(screen.getAllByText('(Ký, ghi rõ họ tên)')).toHaveLength(2);
    expect(screen.queryByText('Người đại diện theo pháp luật')).not.toBeInTheDocument();
    expect(screen.queryByText(/^Trạng thái:/)).not.toBeInTheDocument();
    expect(print).toHaveBeenCalledTimes(1);
  });

  it('says at the top that a draft is not posted, and leaves its number out (Figma 3424:601886)', async () => {
    stubPrint();
    await printEntry(journalEntryDetailFixture);

    expect(
      missingOf([
        'NHÁP – chưa ghi sổ',
        'Số PKT-2027-00001 (số dự kiến) · Ngày 12/01/2027',
        'Trạng thái: Nháp, chưa có số bút toán',
      ]),
    ).toEqual([]);
    expect(screen.queryByText(/^Số bút toán:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/^Người ghi sổ:/)).not.toBeInTheDocument();
  });

  it('prints what the boxes of a draft hold, nothing for a document not filled in yet', async () => {
    stubPrint();
    await printEntry({
      ...journalEntryDetailFixture,
      documentType: null,
      expectedDocumentNumber: null,
      documentDate: null,
    });

    expect(screen.queryByText(/^Số |^Ngày \d/)).not.toBeInTheDocument();
    expect(screen.getByText('Ngày hạch toán: 12/01/2027')).toBeInTheDocument();
  });

  it('says that a cancelled entry is off the books, by whom and why', async () => {
    stubPrint();
    await printEntry({
      ...postedJournalEntryDetailFixture,
      status: EJournalEntryStatus.Cancelled,
      cancelledBy: { id: 'u-kt', name: 'Nguyễn Minh Khoa' },
      cancelledAt: '2027-01-20T02:30:00.000Z',
      cancelReason: 'Ghi trùng hóa đơn',
    });

    expect(
      missingOf([
        'ĐÃ HỦY – không thể hiện trên sổ',
        'Số bút toán: BT-2027-00001',
        'Trạng thái: Đã hủy, không thể hiện trên sổ',
        'Người hủy: Nguyễn Minh Khoa · Thời điểm hủy: 20/01/2027 09:30',
        'Lý do hủy: Ghi trùng hóa đơn',
      ]),
    ).toEqual([]);
  });

  it('says of the original that it is cancelled, on the paper of the MISA version (UC 4.20)', async () => {
    stubPrint();
    await printEntry(
      {
        ...postedJournalEntryDetailFixture,
        status: EJournalEntryStatus.Cancelled,
        cancelledBy: { id: 'u-kt', name: 'Nguyễn Minh Khoa' },
        cancelledAt: '2027-01-20T02:30:00.000Z',
        cancelReason: 'Ghi trùng hóa đơn',
      },
      EBooksVersion.Misa,
    );

    expect(
      missingOf([
        'Số PKT-2027-00001 · Ngày 12/01/2027 · Version MISA',
        'Version gốc: Đã hủy · Người hủy: Nguyễn Minh Khoa · Thời điểm hủy: 20/01/2027 09:30',
        'Lý do hủy: Ghi trùng hóa đơn',
      ]),
    ).toEqual([]);
    // It was edited there, and stays on the books of that version.
    expect(screen.queryByText(/không thể hiện trên sổ/)).not.toBeInTheDocument();
  });

  it('names the entry that reversed one', async () => {
    stubPrint();
    await printEntry({
      ...postedJournalEntryDetailFixture,
      status: EJournalEntryStatus.Reversed,
      related: [
        {
          relation: EJournalEntryRelation.Reversal,
          id: 'je-2',
          entryNumber: 'BT-2027-00002',
          status: EJournalEntryStatus.Posted,
          kind: EJournalEntryKind.Reversal,
          postingDate: '2027-01-25',
          reason: 'Hợp đồng thuê bị hủy',
        },
      ],
    });

    expect(screen.getByText('Trạng thái: Đã bị đảo bởi BT-2027-00002')).toBeInTheDocument();
  });

  it('names the partner or the employee of a line, and the text of its own', async () => {
    stubPrint();
    const { table } = await printEntry({
      ...postedJournalEntryDetailFixture,
      lines: [
        { ...RENT, department: null, description: 'Tiền thuê tầng 5', partner: SONG_HONG },
        {
          ...BANK,
          fundSource: null,
          employee: { id: 'emp-12', code: 'NV0012', name: 'Nguyễn Văn An' },
        },
      ],
    });

    expect(rowsOf(table).slice(1, 3)).toEqual([
      ['6427', 'Tiền thuê tầng 5', 'DT00150 Công ty Sông Hồng', '30.000.000', ''],
      ['1121', 'Thuê văn phòng tháng 1', 'NV0012 Nguyễn Văn An', '', '30.000.000'],
    ]);
  });

  it('hides on paper the pay hidden from the reader (QT-59 d)', async () => {
    stubPrint();
    const { table } = await printEntry({
      ...postedJournalEntryDetailFixture,
      lines: [RENT, { ...BANK, fundSource: null, description: null, payrollMasked: true }],
    });

    expect(rowsOf(table)[2]).toEqual([
      '1121',
      'Dòng lương (đã ẩn chi tiết)',
      'Nhân viên (đã ẩn)',
      '',
      '30.000.000',
    ]);
  });

  it('adds the foreign amount, the kind of rate and the rate of a foreign entry', async () => {
    stubPrint();
    const { table } = await printEntry({
      ...postedJournalEntryDetailFixture,
      currencyCode: 'USD',
      lines: [
        RENT,
        {
          ...BANK,
          foreignAmount: '1200.50',
          rateType: EExchangeRateType.Actual,
          lineExchangeRate: '24989.587672',
        },
      ],
    });

    expect(screen.getByText('Loại tiền: USD')).toBeInTheDocument();
    expect(rowsOf(table).map((row) => row.slice(3, 6))).toEqual([
      ['Số nguyên tệ', 'Loại tỷ giá', 'Tỷ giá'],
      ['', '', ''],
      ['1.200,50', 'Thực tế', '24.989,587672'],
      ['', '', ''],
    ]);
  });

  it('prints the MISA version by name (quy-tac 764)', async () => {
    stubPrint();
    const { asked } = await printEntry(postedJournalEntryDetailFixture, EBooksVersion.Misa);

    expect(asked).toEqual([['je-1', { version: EBooksVersion.Misa }]]);
    expect(
      screen.getByText('Số PKT-2027-00001 · Ngày 12/01/2027 · Version MISA'),
    ).toBeInTheDocument();
  });

  it('prints nothing when the reader lost the right, and says why', async () => {
    const print = stubPrint();
    server.use(
      http.post(PRINTS_URL, () =>
        HttpResponse.json({ code: EApiErrorCode.PermissionDenied, message: 'no' }, { status: 403 }),
      ),
    );
    renderWithProviders(
      <main>
        <EntryPrintButton entryId="je-1" />
      </main>,
      { locale: 'vi' },
    );

    await userEvent.click(await screen.findByRole('button', { name: 'In phiếu kế toán' }));

    expect(
      await findToast('Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên'),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'In phiếu kế toán' })).toBeEnabled(),
    );
    expect(print).not.toHaveBeenCalled();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});
