import {
  composePermissionCode,
  EAuditModule,
  EExchangeRateType,
  EJournalAttachmentPurpose,
  EJournalEntryAction,
  EJournalEntryCopyKind,
  EJournalEntryKind,
  EJournalEntryRelation,
  EJournalEntryStatus,
  EJournalHistoryAction,
  EPermissionAction,
} from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { copyJournalEntryPath, TRACE_STATE } from '@/features/journal';
import {
  journalEntryDetailFixture,
  mindraFixture,
  postedJournalEntryDetailFixture,
  renderWithProviders,
  server,
  signInWith,
} from '@/test-utils';

import { JournalEntryDetail } from './journal-entry-detail';

import type { IJournalEntryDetail, IRelatedJournalEntry } from '@finny/shared';

import type { IEntryDetailSlots, IEntrySlotProps } from './entry-detail-slots';

const VIEW = [composePermissionCode(EAuditModule.Fin13, EPermissionAction.View)];
const chiefAccountant = { id: 'u-kt', name: 'Nguyễn Minh Khoa' };

const renderDetail = (
  entry: IJournalEntryDetail,
  {
    slots,
    route,
    searchParams,
  }: { slots?: IEntryDetailSlots; route?: string; searchParams?: string } = {},
) => {
  signInWith(VIEW, mindraFixture);
  return renderWithProviders(<JournalEntryDetail entry={entry} slots={slots} />, {
    locale: 'vi',
    route,
    searchParams,
  });
};

/** The item at `index`, failing the test when there is none. */
const nth = <T,>(items: readonly T[], index: number): T => {
  const item = items[index];
  if (item === undefined) throw new Error(`No item at ${index}`);
  return item;
};

/** The text of each cell of a row of a table. */
const cellsOf = (row: HTMLElement) =>
  within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent);

const linesTable = () => nth(screen.getAllByRole('table'), 0);

describe('JournalEntryDetail', () => {
  it('adds the lines up to the dong, past what a number holds', () => {
    const [first] = postedJournalEntryDetailFixture.lines;
    if (!first) throw new Error('the fixture has lines');
    const amount = 999_999_999_999_999;
    const lines = Array.from({ length: 22 }, (_, index) => ({
      ...first,
      id: `line-${index}`,
      lineNo: index + 1,
      debit: index % 2 === 0 ? amount : 0,
      credit: index % 2 === 0 ? 0 : amount,
    }));

    renderDetail({ ...postedJournalEntryDetailFixture, lines });

    const total = nth(within(linesTable()).getAllByRole('row'), lines.length + 1);
    expect(cellsOf(total).slice(1, 5)).toEqual([
      'Tổng',
      '10.999.999.999.999.989',
      '10.999.999.999.999.989',
      'Chênh lệch Nợ Có: 0',
    ]);
    expect(screen.getByText('Tổng Nợ bằng tổng Có')).toBeInTheDocument();
  });

  it('says of a line that its cost is not deductible (FIN-02, "Dấu được trừ")', () => {
    const [rent, ...others] = postedJournalEntryDetailFixture.lines;
    if (!rent) throw new Error('the fixture has lines');
    renderDetail({
      ...postedJournalEntryDetailFixture,
      lines: [{ ...rent, isDeductible: false }, ...others],
    });

    const tag = 'Không được trừ khi tính thuế';
    const [first, second] = [1, 2].map((row) =>
      within(nth(within(linesTable()).getAllByRole('row'), row)),
    );
    expect(first?.getByText(tag)).toBeInTheDocument();
    expect(second?.queryByText(tag)).not.toBeInTheDocument();
  });

  it('sits under the payroll import that made it, a way back to it (UC 4.16, 5d)', () => {
    renderDetail({
      ...journalEntryDetailFixture,
      payrollImport: { id: 'pi-2025-07', salaryMonth: '2025-07' },
    });

    const crumbs = within(screen.getByRole('navigation', { name: 'Đường dẫn' }));
    expect(crumbs.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Kế toán',
      'Bảng lương 07/2025',
    ]);
    expect(crumbs.getByRole('link', { name: 'Bảng lương 07/2025' })).toHaveAttribute(
      'href',
      '/ledger/payroll-imports/pi-2025-07',
    );
  });

  it('names no import above an entry of another origin', () => {
    renderDetail(journalEntryDetailFixture);

    const crumbs = within(screen.getByRole('navigation', { name: 'Đường dẫn' }));
    expect(crumbs.getAllByRole('link')).toHaveLength(1);
    expect(crumbs.getByText('Bút toán')).toHaveAttribute('aria-current', 'page');
  });

  it('shows a posted entry as Figma 1475:262667 draws it, with its marks and cards', async () => {
    renderDetail(postedJournalEntryDetailFixture);

    expect(
      screen.getByRole('heading', { level: 1, name: 'BT-2027-00001 · Thuê văn phòng tháng 1' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Đã ghi sổ')).toBeInTheDocument();
    expect(screen.getByText('Thiếu tệp')).toBeInTheDocument();
    expect(screen.getByText('Cần xuất lại')).toBeInTheDocument();
    expect(await screen.findByText('Mindra')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Nhân bản' })).toHaveAttribute(
      'href',
      copyJournalEntryPath('je-1', EJournalEntryCopyKind.Duplicate),
    );
    expect(screen.queryByRole('button', { name: 'Quay lại' })).not.toBeInTheDocument();

    expect(screen.getByText('PKT-2027-00001')).toBeInTheDocument();
    expect(screen.getByText('Thông thường')).toBeInTheDocument();
    expect(screen.getByText('12/01/2027 09:20')).toBeInTheDocument();

    const rows = within(linesTable()).getAllByRole('row');
    expect(cellsOf(nth(rows, 1))).toEqual([
      '1',
      '6427',
      '30.000.000',
      '',
      '',
      'Phòng Kế toán',
      'Thuê văn phòng',
      '',
      '',
      '',
      '1121',
    ]);
    expect(cellsOf(nth(rows, 3)).slice(0, 5)).toEqual([
      '',
      'Tổng',
      '30.000.000',
      '30.000.000',
      'Chênh lệch Nợ Có: 0',
    ]);
    expect(screen.getByText('Tổng Nợ bằng tổng Có')).toBeInTheDocument();

    expect(screen.getByText('Chưa có tệp đính kèm')).toBeInTheDocument();
    expect(screen.getByText('Chưa có tệp gốc')).toBeInTheDocument();

    // The reversal is still a draft: it has no number to show.
    expect(screen.getByRole('link', { name: 'Chưa có số' })).toHaveAttribute(
      'href',
      '/ledger/entries/je-2',
    );
    expect(screen.getByText('Hợp đồng thuê bị hủy')).toBeInTheDocument();

    expect(screen.getByText('Dòng 2 · Có 1121 · 30.000.000')).toBeInTheDocument();
    expect(screen.getByText('02 Tiền chi trả cho người cung cấp')).toBeInTheDocument();
    expect(screen.getByText('Hệ thống tự gắn khi ghi sổ')).toBeInTheDocument();

    const history = await screen.findByRole('list', { name: 'Lịch sử thay đổi' });
    expect(
      within(history)
        .getAllByRole('listitem')
        .map((event) => event.textContent),
    ).toEqual([
      'Nguyễn Minh Khoa ghi sổ lúc 14/01/2027 10:15',
      'Trần Thị Bình lập lúc 12/01/2027 09:15',
    ]);
  });

  it('adds the currency, the amounts and the rates of an entry in a foreign one (Figma 1823:72143)', () => {
    const paidInDollars = {
      foreignAmount: '1200.00',
      rateType: EExchangeRateType.Book,
      lineExchangeRate: '25000.000000',
    };
    renderDetail({
      ...postedJournalEntryDetailFixture,
      currencyCode: 'USD',
      lines: postedJournalEntryDetailFixture.lines.map((line) =>
        line.credit > 0 ? { ...line, ...paidInDollars } : line,
      ),
    });

    expect(screen.getByText('Loại tiền').nextElementSibling).toHaveTextContent('USD');
    const rows = within(linesTable()).getAllByRole('row');
    const headers = within(nth(rows, 0)).getAllByRole('columnheader');
    expect(headers.slice(0, 7).map((header) => header.textContent)).toEqual([
      'Dòng',
      'Tài khoản',
      'Số nguyên tệ',
      'Loại tỷ giá',
      'Tỷ giá',
      'Số tiền Nợ',
      'Số tiền Có',
    ]);
    expect(cellsOf(nth(rows, 1)).slice(1, 7)).toEqual(['6427', '', '', '', '30.000.000', '']);
    expect(cellsOf(nth(rows, 2)).slice(1, 7)).toEqual([
      '1121',
      '1.200,00',
      'Ghi sổ',
      '25.000',
      '',
      '30.000.000',
    ]);
  });

  it('names a draft by its description, with the number it expects and no cash flow yet', async () => {
    renderDetail(journalEntryDetailFixture);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Chi tiết bút toán · Thuê văn phòng tháng 1' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Mindra · chưa có số bút toán')).toBeInTheDocument();
    expect(screen.getByText('Nháp')).toBeInTheDocument();
    expect(screen.getByText('PKT-2027-00001 (số dự kiến)')).toBeInTheDocument();
    expect(screen.queryByText('Thiếu tệp')).not.toBeInTheDocument();
    expect(screen.queryByText('Chưa có tệp gốc')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Lưu chuyển tiền' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Bút toán liên quan' })).not.toBeInTheDocument();
  });

  it('offers "In phiếu kế toán" before "Nhân bản" when the server allows it (UC 4.7 bước 9)', () => {
    const { unmount } = renderDetail(journalEntryDetailFixture);
    const print = screen.getByRole('button', { name: 'In phiếu kế toán' });
    const duplicate = screen.getByRole('link', { name: 'Nhân bản' });
    expect(print.compareDocumentPosition(duplicate)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    unmount();

    renderDetail({ ...journalEntryDetailFixture, allowedActions: [EJournalEntryAction.Duplicate] });
    expect(screen.queryByRole('button', { name: 'In phiếu kế toán' })).not.toBeInTheDocument();
  });

  it('says a cancelled entry is off the books and keeps its numbers (Figma 1475:218960)', () => {
    renderDetail({
      ...postedJournalEntryDetailFixture,
      status: EJournalEntryStatus.Cancelled,
      cancelledBy: chiefAccountant,
      cancelledAt: '2027-01-20T02:30:00.000Z',
      cancelReason: 'Ghi nhầm khoản chi cá nhân vào chi phí công ty',
      needsMisaReexport: false,
      related: [],
      allowedActions: [EJournalEntryAction.Duplicate],
    });

    expect(screen.getByText('Bút toán đã hủy, không thể hiện trên sổ')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Hủy bởi Nguyễn Minh Khoa lúc 20/01/2027 09:30. Số BT-2027-00001 và PKT-2027-00001 không cấp lại cho bút toán khác.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Lý do hủy')).toBeInTheDocument();
    expect(screen.getByText('Ghi nhầm khoản chi cá nhân vào chi phí công ty')).toBeInTheDocument();
    expect(screen.getByText('Giữ nguyên các dòng, chỉ để xem')).toBeInTheDocument();
    expect(screen.queryByText('Thiếu tệp')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Lưu chuyển tiền' })).not.toBeInTheDocument();
  });

  it('leads to the reversal of a reversed entry, and says what "Lập lại" copies (UC 4.7, 9a)', () => {
    renderDetail({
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
          reason: 'Ghi trùng hóa đơn đã có ở phiếu chi',
        },
      ],
      allowedActions: [EJournalEntryAction.Duplicate, EJournalEntryAction.Redo],
    });

    expect(screen.getByText('Bút toán này đã bị đảo bởi BT-2027-00002')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Mở bút toán đảo' })).toHaveAttribute(
      'href',
      '/ledger/entries/je-2',
    );
    expect(screen.getByText(/^Lập lại bút toán đúng: chép loại chứng từ/)).toBeInTheDocument();
    expect(screen.getByText('Nội dung giữ nguyên')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'BT-2027-00002' })).toHaveAttribute(
      'href',
      '/ledger/entries/je-2',
    );
    expect(screen.getByText('Đảo')).toBeInTheDocument();
  });

  /** Cancelled, it turns nothing around any more, and the entry still tells of it. */
  const cancelledReversal: IRelatedJournalEntry = {
    relation: EJournalEntryRelation.Reversal,
    id: 'je-2',
    entryNumber: 'BT-2027-00002',
    status: EJournalEntryStatus.Cancelled,
    kind: EJournalEntryKind.Reversal,
    postingDate: '2027-01-25',
    reason: 'Ghi trùng hóa đơn đã có ở phiếu chi',
  };

  /** What the row of an entry of "Bút toán liên quan" says that entry is. */
  const kindOf = (entryNumber: string) =>
    within(screen.getByRole('row', { name: new RegExp(entryNumber) })).getAllByRole('cell')[1]
      ?.textContent;

  it('names the reversal in force, not the one cancelled before it (UC 4.5, 1d)', () => {
    renderDetail({
      ...postedJournalEntryDetailFixture,
      status: EJournalEntryStatus.Reversed,
      related: [
        cancelledReversal,
        {
          ...cancelledReversal,
          id: 'je-3',
          entryNumber: 'BT-2027-00003',
          status: EJournalEntryStatus.Posted,
        },
      ],
    });

    expect(screen.getByText('Bút toán này đã bị đảo bởi BT-2027-00003')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Mở bút toán đảo' })).toHaveAttribute(
      'href',
      '/ledger/entries/je-3',
    );
    expect(kindOf('BT-2027-00002')).toBe('ĐảoĐã hủy');
    expect(kindOf('BT-2027-00003')).toBe('Đảo');
  });

  it('shows an entry back on the books once its reversal is cancelled (UC 4.5, 1d)', async () => {
    const event = {
      id: 'al-3',
      action: EJournalHistoryAction.CancelReversal,
      actor: chiefAccountant,
      at: '2027-01-26T02:00:00.000Z',
    };
    server.use(http.get('*/journal-entries/:id/history', () => HttpResponse.json([event])));
    renderDetail({ ...postedJournalEntryDetailFixture, related: [cancelledReversal] });

    expect(screen.queryByText(/^Bút toán này đã bị đảo/)).not.toBeInTheDocument();
    expect(kindOf('BT-2027-00002')).toBe('ĐảoĐã hủy');
    expect(
      await screen.findByText(/Nguyễn Minh Khoa hủy bút toán đảo lúc 26\/01\/2027 09:00/),
    ).toBeInTheDocument();
  });

  const original: IRelatedJournalEntry = {
    relation: EJournalEntryRelation.Original,
    id: 'je-10',
    entryNumber: 'BT-2027-00010',
    status: EJournalEntryStatus.Reversed,
    kind: EJournalEntryKind.Normal,
    postingDate: '2027-01-12',
    reason: null,
  };

  it('names the entry a reversal turns around, and why (UC 4.7, 9b)', () => {
    renderDetail({
      ...postedJournalEntryDetailFixture,
      kind: EJournalEntryKind.Reversal,
      related: [original],
    });

    expect(
      screen.getByText('Bút toán đảo của BT-2027-00010. Lý do: Quy định bắt buộc phải đảo'),
    ).toBeInTheDocument();
  });

  it('says both that a reversal is cancelled and what it turned around (UC 4.7, 9b, 9f)', () => {
    renderDetail({
      ...postedJournalEntryDetailFixture,
      kind: EJournalEntryKind.Reversal,
      status: EJournalEntryStatus.Cancelled,
      cancelledBy: chiefAccountant,
      cancelledAt: '2027-01-26T02:00:00.000Z',
      related: [{ ...original, status: EJournalEntryStatus.Posted }],
    });

    expect(screen.getByText('Bút toán đã hủy, không thể hiện trên sổ')).toBeInTheDocument();
    expect(
      screen.getByText('Bút toán đảo của BT-2027-00010. Lý do: Quy định bắt buộc phải đảo'),
    ).toBeInTheDocument();
  });

  it('shows what the other flows plug in, each in its place', () => {
    const EditButton = ({ entry }: IEntrySlotProps) => (
      <button type="button">{`Sửa ${entry.id}`}</button>
    );
    const CancelButton = () => <button type="button">Hủy bút toán</button>;
    const Note = () => <p>Ghi chú của UF-2</p>;
    const Attach = () => <button type="button">Đính kèm tệp</button>;
    const EditIndicator = () => <button type="button">Sửa chỉ tiêu</button>;
    const Revisions = () => <h2>Lịch sử sửa</h2>;

    renderDetail(postedJournalEntryDetailFixture, {
      slots: {
        actions: [EditButton, CancelButton],
        banners: [Note],
        attachmentActions: Attach,
        cashFlowActions: EditIndicator,
        revisions: Revisions,
      },
    });

    const duplicate = screen.getByRole('link', { name: 'Nhân bản' });
    const edit = screen.getByRole('button', { name: 'Sửa je-1' });
    const cancel = screen.getByRole('button', { name: 'Hủy bút toán' });
    // "Nhân bản" first, then the pieces in the order of the list.
    expect(duplicate.compareDocumentPosition(edit)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(edit.compareDocumentPosition(cancel)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(screen.getByText('Ghi chú của UF-2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Đính kèm tệp' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sửa chỉ tiêu' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Lịch sử sửa' })).toBeInTheDocument();
  });

  it('marks the line a trace came for, scrolls to it, and goes back one step on "Quay lại"', async () => {
    const user = userEvent.setup();
    // jsdom does not lay out, hence has no scrolling of its own.
    const scrolled: Element[] = [];
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value(this: Element) {
        scrolled.push(this);
      },
    });
    const { router } = renderDetail(postedJournalEntryDetailFixture, {
      route: '/ledger/accounts',
      searchParams: 'line=jl-2',
    });

    const rows = within(linesTable()).getAllByRole('row');
    expect(rows[2]).toHaveAttribute('aria-selected', 'true');
    expect(rows[1]).not.toHaveAttribute('aria-selected');
    expect(scrolled).toEqual([rows[2]]);
    Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');

    await act(async () => {
      await router.navigate('/ledger/entries/je-1', { state: TRACE_STATE });
    });
    await user.click(screen.getByRole('button', { name: 'Quay lại' }));

    expect(router.state.location.pathname).toBe('/ledger/accounts');
    expect(screen.queryByRole('button', { name: 'Quay lại' })).not.toBeInTheDocument();
  });

  it('opens a file in a new tab from "Xem"', async () => {
    const user = userEvent.setup();
    const tab = { location: { assign: vi.fn() }, close: vi.fn() };
    vi.stubGlobal(
      'open',
      vi.fn(() => tab),
    );
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:file-1' }));
    renderDetail({
      ...postedJournalEntryDetailFixture,
      attachments: [
        {
          id: 'att-1',
          storedFileId: 'sf-1',
          fileName: 'hop-dong-thue-2027.pdf',
          byteSize: 1_258_291,
          purpose: EJournalAttachmentPurpose.Evidence,
          fileCategory: null,
          note: null,
          attachedBy: chiefAccountant,
          attachedAt: '2027-01-12T03:00:00.000Z',
          version: 1,
        },
      ],
      missingAttachmentReasons: [],
    });

    expect(screen.getByText('hop-dong-thue-2027.pdf · 1,2 MB')).toBeInTheDocument();
    expect(screen.getByText('Tệp đính kèm: 1')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Xem tệp hop-dong-thue-2027.pdf' }));

    await waitFor(() => expect(tab.location.assign).toHaveBeenCalledWith('blob:file-1'));
    vi.unstubAllGlobals();
  });

  it('says so when the change history cannot be read', async () => {
    server.use(
      http.get('*/journal-entries/:id/history', () => HttpResponse.json({}, { status: 500 })),
    );
    renderDetail(postedJournalEntryDetailFixture);

    expect(
      await screen.findByText('Lịch sử thay đổi: chưa tải được. Hãy tải lại trang'),
    ).toBeInTheDocument();
  });
});
