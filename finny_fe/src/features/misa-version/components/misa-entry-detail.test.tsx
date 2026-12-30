import { EApiErrorCode, EMisaEntryAction, EMissingAttachmentReason } from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  MISA_JOURNAL_PATH,
  misaEntryEditPath,
  misaEntryPath,
  TRACE_STATE,
} from '@/features/journal';
import {
  contractAttachmentFixture,
  editedMisaEntryDetailFixture,
  findToast,
  mindraFixture,
  misaEntryDetailFixture,
  misaEntryHistoryFixture,
  orphanMisaEntryDetailFixture,
  outdatedMisaEntryDetailFixture,
  renderWithProviders,
  reversedOrbisJournalEntryDetailFixture,
  server,
  signInWith,
} from '@/test-utils';

import { MisaEntryDetail } from './misa-entry-detail';

import type { IMisaEntryDetail } from '@finny/shared';
import type { JsonBodyType } from 'msw';

const MISA_URL = '*/journal-entries/:id/misa-version';
const KEEP = 'Giữ bản đã sửa';
const TAKE = 'Lấy theo version gốc';
const LIST = '/ledger/journal?version=MISA&period=ap-2027-01&page=2';

const renderDetail = async (detail: IMisaEntryDetail, searchParams = '') => {
  signInWith([], mindraFixture);
  const app = renderWithProviders(
    <main>
      <MisaEntryDetail detail={detail} />
    </main>,
    { locale: 'vi', route: misaEntryPath(detail.entry.id), searchParams },
  );
  await act(async () =>
    app.router.navigate(misaEntryPath(detail.entry.id), { state: { misaList: LIST } }),
  );
  return app;
};

const press = async (name: string): Promise<void> =>
  userEvent.click(screen.getByRole('button', { name }));

/** The bodies sent to a choice, answered with `body`. */
const answerChoice = (path: 'keep' | 'take-original', body: JsonBodyType, status = 200) => {
  const sent: unknown[] = [];
  server.use(
    http.post(`${MISA_URL}/${path}`, async ({ request }) => {
      sent.push(await request.json());
      return HttpResponse.json(body, { status });
    }),
  );
  return sent;
};

const cellsOf = (row: HTMLElement): (string | null)[] =>
  within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent);

/** What the card of a version says: the headers of its table, then its lines and the total. */
const readVersion = (name: string) => {
  const card = screen.getByRole('region', { name });
  const headers = within(card)
    .getAllByRole('columnheader')
    .map((header) => header.textContent);
  const [, ...rows] = within(card).getAllByRole('row');
  return { headers, rows: rows.map(cellsOf) };
};

describe('MisaEntryDetail (UC 4.18 bước 2)', () => {
  it('shows an entry nobody edited, closed: its number, its version, "Sửa" and nothing else to do', async () => {
    await renderDetail(misaEntryDetailFixture);

    expect(
      screen.getByRole('heading', { level: 1, name: 'BT-2027-00001 · Thuê văn phòng tháng 1' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Pháp nhân: Mindra · Version MISA')).toBeInTheDocument();
    expect(screen.getByText('Đã chốt')).toBeInTheDocument();
    expect(screen.queryByText('Đã ghi sổ')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sửa' })).toHaveAttribute(
      'href',
      misaEntryEditPath('je-1'),
    );
    expect(screen.queryByRole('button', { name: TAKE })).not.toBeInTheDocument();
    const ofOriginal = ['Hủy bút toán', 'Ghi đảo (quy định bắt buộc)', 'Nhân bản'];
    expect(ofOriginal.filter((name) => screen.queryByText(name) !== null)).toEqual([]);
  });

  it('is marked "Thiếu tệp" as the original is, among its other labels (QT "Thiếu tệp")', async () => {
    const { entry } = editedMisaEntryDetailFixture;
    await renderDetail({
      ...editedMisaEntryDetailFixture,
      entry: {
        ...entry,
        missingAttachmentReasons: [EMissingAttachmentReason.DocumentType],
      },
    });

    expect(screen.getByText('Thiếu tệp')).toBeInTheDocument();
    expect(screen.getByText('Đã sửa khác version gốc')).toBeInTheDocument();
  });

  it.each(['Mở bút toán đảo', 'BT-2027-00006'])(
    'leads to the reversal in this version by "%s", and through it to the same list',
    async (name) => {
      const { related, status } = reversedOrbisJournalEntryDetailFixture;
      const { router } = await renderDetail({
        ...misaEntryDetailFixture,
        entry: { ...misaEntryDetailFixture.entry, related, status },
      });

      await userEvent.click(screen.getByRole('link', { name }));

      await waitFor(() =>
        expect(router.state.location.pathname).toBe(misaEntryPath(related[0]?.id ?? '')),
      );
      expect(router.state.location.state).toEqual({ misaList: LIST });
    },
  );

  it('has the cards of the original but the cash flow, which the original alone has', async () => {
    await renderDetail(misaEntryDetailFixture);

    const cards = screen.getAllByRole('heading', { level: 2 }).map((card) => card.textContent);
    expect(cards).toEqual(['Thông tin chung', 'Các dòng Nợ Có', 'Tệp đính kèm']);
    // Files are looked at here, and changed on the form of "Sửa" alone.
    expect(screen.queryByRole('button', { name: /tệp/i })).not.toBeInTheDocument();
  });

  it('shows what an edited entry is marked with, and both ways on', async () => {
    await renderDetail(editedMisaEntryDetailFixture);

    expect(screen.getByText('Chưa chốt')).toBeInTheDocument();
    expect(screen.getByText('Đã sửa khác version gốc')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sửa' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: TAKE })).toBeEnabled();
    expect(screen.queryByRole('button', { name: KEEP })).not.toBeInTheDocument();
  });

  it('has no button for whoever may only look (UC 4.18, 3a)', async () => {
    await renderDetail({ ...editedMisaEntryDetailFixture, allowedActions: [] });
    // Whoever reads the entry prints it (UC 4.7 bước 9; Figma 3424:641189).
    expect(screen.getByRole('button', { name: 'In phiếu kế toán' })).toBeEnabled();

    expect(await screen.findByText('Pháp nhân: Mindra · Version MISA')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Sửa' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: TAKE })).not.toBeInTheDocument();
  });

  it('tells what was done here and to the original, newest first (UC 4.18 bước 4)', async () => {
    server.use(http.get(`${MISA_URL}/history`, () => HttpResponse.json(misaEntryHistoryFixture)));
    await renderDetail(editedMisaEntryDetailFixture);

    const history = await screen.findByRole('list', { name: 'Lịch sử thay đổi' });
    expect(
      within(history)
        .getAllByRole('listitem')
        .map((event) => event.textContent),
    ).toEqual([
      'Nguyễn Minh Khoa sửa ở version MISA lúc 26/01/2027 09:05',
      'Nguyễn Minh Khoa ghi sổ lúc 14/01/2027 10:15',
      'Trần Thị Bình lập lúc 12/01/2027 09:15',
    ]);
  });
});

describe('an entry a trace came for (UC 4.9 bước 3)', () => {
  /** Every row the page scrolled to: jsdom does not lay out, hence has no scrolling of its own. */
  const watchScrolling = (): Element[] => {
    const scrolled: Element[] = [];
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value(this: Element) {
        scrolled.push(this);
      },
    });
    onTestFinished(() => {
      Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
    });
    return scrolled;
  };

  it('brings out the line that was pressed, and scrolls to it', async () => {
    const scrolled = watchScrolling();
    await renderDetail(editedMisaEntryDetailFixture, 'line=ml-2');

    const rows = screen.getAllByRole('row');
    expect(rows.filter((row) => row.getAttribute('aria-selected') === 'true')).toEqual([rows[2]]);
    expect(scrolled).toEqual([rows[2]]);
  });

  it('brings it out where two versions are compared, in the MISA version alone', async () => {
    const scrolled = watchScrolling();
    await renderDetail(outdatedMisaEntryDetailFixture, 'line=ml-2');

    const inMisa = within(
      screen.getByRole('region', { name: 'Version MISA (bản đã sửa)' }),
    ).getAllByRole('row');
    const traced = screen
      .getAllByRole('row')
      .filter((row) => row.getAttribute('aria-current') === 'true');
    expect(traced).toEqual([inMisa[2]]);
    expect(scrolled).toEqual(traced);
  });

  it('goes back one step on "Quay lại", which only a page opened by a trace has', async () => {
    const { router } = await renderDetail(misaEntryDetailFixture);
    expect(screen.queryByRole('button', { name: 'Quay lại' })).not.toBeInTheDocument();
    await act(async () => router.navigate('/ledger/general-ledger'));
    await act(async () => router.navigate(misaEntryPath('je-1'), { state: TRACE_STATE }));

    await press('Quay lại');

    await waitFor(() => expect(router.state.location.pathname).toBe('/ledger/general-ledger'));
  });

  it('hands the form the list the entry was opened from, not the trace: the page is left for good', async () => {
    const { router } = await renderDetail(misaEntryDetailFixture);
    const state = { misaList: LIST, ...TRACE_STATE };
    await act(async () => router.navigate(misaEntryPath('je-1'), { state }));

    await userEvent.click(screen.getByRole('link', { name: 'Sửa' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(misaEntryEditPath('je-1')));
    expect(router.state.location.state).toEqual({ misaList: LIST });
  });
});

describe('"Lấy theo version gốc" of an edited entry (UC 4.18)', () => {
  it('sends what the page read, and says so', async () => {
    const sent = answerChoice('take-original', { detail: misaEntryDetailFixture });
    const { router } = await renderDetail(editedMisaEntryDetailFixture);

    await press(TAKE);

    await findToast('Đã lấy bút toán BT-2027-00001 ở version MISA theo version gốc');
    expect(sent).toEqual([{ version: 2, originalChanges: 0 }]);
    expect(router.state.location.pathname).toBe(misaEntryPath('je-1'));
  });

  it('is sent once: nothing else may be pressed until the answer', async () => {
    let answer = (): void => undefined;
    const isHeld = new Promise<void>((resolve) => {
      answer = resolve;
    });
    let sent = 0;
    server.use(
      http.post(`${MISA_URL}/take-original`, async () => {
        sent += 1;
        await isHeld;
        return HttpResponse.json({ detail: misaEntryDetailFixture });
      }),
    );
    await renderDetail(editedMisaEntryDetailFixture);

    await userEvent.dblClick(screen.getByRole('button', { name: TAKE }));

    await waitFor(() => expect(screen.getByRole('button', { name: TAKE })).toBeDisabled());
    // The form would be filled with what is about to go.
    expect(screen.getByRole('button', { name: 'Sửa' })).toBeDisabled();
    expect(screen.queryByRole('link', { name: 'Sửa' })).not.toBeInTheDocument();
    answer();
    await waitFor(() => expect(screen.getByRole('button', { name: TAKE })).toBeEnabled());
    expect(screen.getByRole('link', { name: 'Sửa' })).toBeInTheDocument();
    expect(sent).toBe(1);
  });

  it('says why nothing was taken, and stays on the page (UC 4.20, 4a)', async () => {
    answerChoice('take-original', { code: EApiErrorCode.Internal }, 500);
    const { router } = await renderDetail(editedMisaEntryDetailFixture);

    await press(TAKE);

    await findToast('Xử lý bút toán không thành công, dữ liệu chưa thay đổi. Hãy thử lại');
    expect(router.state.location.pathname).toBe(misaEntryPath('je-1'));
    expect(screen.getByRole('button', { name: TAKE })).toBeEnabled();
  });
});

describe('two versions of an entry side by side (UC 4.20)', () => {
  it('shows the original as it is now and the copy edited here, with what differs and no more', async () => {
    await renderDetail(outdatedMisaEntryDetailFixture);

    expect(screen.getByText('Version gốc đã đổi, kiểm lại')).toBeInTheDocument();
    const headers = [
      'Dòng',
      'Tài khoản',
      'Số tiền Nợ',
      'Số tiền Có',
      'Phòng ban',
      'Hạng mục chi phí',
      'Tài khoản đối ứng',
    ];
    const rent = ['Phòng Kế toán', 'Thuê văn phòng', '1121'];
    const original = readVersion('Version gốc');
    expect(original.headers).toEqual(headers);
    expect(original.rows).toEqual([
      ['1khác version kia', '6427', '32.000.000', '', ...rent],
      ['2khác version kia', '1121', '', '32.000.000', '', '', '6427'],
      ['', 'Tổng', '32.000.000', '32.000.000', ''],
    ]);
    expect(readVersion('Version MISA (bản đã sửa)')).toEqual({
      headers,
      rows: [
        ['1khác version kia', '6427', '20.000.000', '', ...rent],
        ['2khác version kia', '6422', '10.000.000', '', ...rent],
        ['3khác version kia', '1121', '', '30.000.000', '', '', '6422, 6427'],
        ['', 'Tổng', '30.000.000', '30.000.000', ''],
      ],
    });
  });

  it('marks only the lines that differ', async () => {
    const { original, entry } = outdatedMisaEntryDetailFixture;
    if (!original) throw new Error('the fixture holds two versions');
    const [rent, bank] = original.lines;
    if (!rent || !bank) throw new Error('the original holds two lines');
    await renderDetail({
      ...outdatedMisaEntryDetailFixture,
      entry: {
        ...entry,
        lines: [
          { ...rent, id: 'ml-1' },
          { ...bank, id: 'ml-2', credit: 1 },
        ],
      },
    });

    const linesOf = (name: string): (string | null | undefined)[] =>
      readVersion(name).rows.map(([lineNo]) => lineNo);
    expect(linesOf('Version gốc')).toEqual(['1', '2khác version kia', '']);
    expect(linesOf('Version MISA (bản đã sửa)')).toEqual(['1', '2khác version kia', '']);
  });

  it('names no employee on the line of the pay of whoever may not see it', async () => {
    const { entry } = outdatedMisaEntryDetailFixture;
    const [rent, ...others] = entry.lines;
    if (!rent) throw new Error('the fixture holds a line');
    await renderDetail({
      ...outdatedMisaEntryDetailFixture,
      entry: {
        ...entry,
        lines: [{ ...rent, employee: null, payrollMasked: true }, ...others],
      },
    });

    const { headers, rows } = readVersion('Version MISA (bản đã sửa)');
    const employees = rows.map((cells) => cells[headers.indexOf('Nhân viên')]);
    expect(employees.slice(0, 3)).toEqual(['Nhân viên (đã ẩn)', '', '']);
  });

  it('tells both values of a field the versions differ in, and one of the others', async () => {
    const { entry } = outdatedMisaEntryDetailFixture;
    await renderDetail({
      ...outdatedMisaEntryDetailFixture,
      entry: {
        ...entry,
        postingDate: '2027-01-31',
        documentNumber: null,
        attachments: [contractAttachmentFixture],
      },
    });

    const card = within(screen.getByRole('region', { name: 'Thông tin chung' }));
    const valueOf = (label: string): string | null | undefined =>
      card.getByText(label).nextElementSibling?.textContent;
    expect(valueOf('Ngày hạch toán')).toBe('Version gốc: 12/01/2027Version MISA: 31/01/2027');
    expect(valueOf('Số chứng từ')).toBe('Version gốc: PKT-2027-00001Version MISA: không có');
    expect(valueOf('Tệp đính kèm')).toBe(
      'Version gốc: không cóVersion MISA: hop-dong-thue-2027.pdf',
    );
    expect(valueOf('Ngày chứng từ')).toBe('12/01/2027');
    expect(card.queryByText('Loại tiền')).not.toBeInTheDocument();
  });

  it('keeps the edited copy at one press (bước 3)', async () => {
    const sent = answerChoice('keep', editedMisaEntryDetailFixture);
    const { router } = await renderDetail(outdatedMisaEntryDetailFixture);
    expect(screen.queryByRole('link', { name: 'Sửa' })).not.toBeInTheDocument();

    await press(KEEP);

    await findToast('Đã giữ bản đã sửa của bút toán BT-2027-00001 ở version MISA');
    expect(sent).toEqual([{ version: 2, originalChanges: 1 }]);
    expect(router.state.location.pathname).toBe(misaEntryPath('je-1'));
  });

  it('says who changed the entry first, and shows both versions still (3b)', async () => {
    const mentions = [
      'BT-2027-00001',
      'Lê Minh Châu',
      'CHIEF_ACCOUNTANT',
      '2027-01-28T02:15:00.000Z',
    ];
    answerChoice('keep', { code: EApiErrorCode.MisaEntryChanged, mentions }, 409);
    await renderDetail(outdatedMisaEntryDetailFixture);

    await press(KEEP);

    await findToast(
      'Bút toán BT-2027-00001 đã được Lê Minh Châu, Kế toán trưởng, đổi lúc 09:15 28/01/2027. Hãy tải lại trang để xem bản mới nhất',
    );
    expect(screen.getByRole('region', { name: 'Version gốc' })).toBeInTheDocument();
  });

  it('shows both versions and no button to whoever may only look', async () => {
    await renderDetail({ ...outdatedMisaEntryDetailFixture, allowedActions: [] });

    expect(screen.getByRole('region', { name: 'Version gốc' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Version MISA (bản đã sửa)' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: KEEP })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: TAKE })).not.toBeInTheDocument();
  });
});

describe('an entry whose original was cancelled (UC 4.20 bước 4)', () => {
  it('tells who cancelled the original, when and why, in the place of its lines', async () => {
    await renderDetail(orphanMisaEntryDetailFixture);

    const original = within(screen.getByRole('region', { name: 'Version gốc' }));
    expect(original.getByText('Đã hủy')).toBeInTheDocument();
    expect(original.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Người hủy: Nguyễn Minh Khoa',
      'Thời điểm hủy: 27/01/2027 10:30',
      'Lý do: Hợp đồng thuê bị hủy',
    ]);
    expect(original.queryByRole('table')).not.toBeInTheDocument();
    expect(readVersion('Version MISA (bản đã sửa)').rows).toHaveLength(4);
    expect(screen.queryByRole('button', { name: KEEP })).not.toBeInTheDocument();
  });

  it('takes the entry out of the MISA version, and goes back to the list as it stood', async () => {
    answerChoice('take-original', { detail: null });
    const { router } = await renderDetail(orphanMisaEntryDetailFixture);

    await press(TAKE);

    expect(
      await screen.findByText('Đã đưa bút toán BT-2027-00001 ra khỏi version MISA'),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(router.state.location.pathname + router.state.location.search).toBe(LIST),
    );
  });

  it('goes back to the journal of the current period when the page was opened by its address', async () => {
    answerChoice('take-original', { detail: null });
    const { router } = await renderDetail(orphanMisaEntryDetailFixture);
    await act(async () => router.navigate(misaEntryPath('je-1'), { state: null }));

    await press(TAKE);

    await waitFor(() =>
      expect(router.state.location.pathname + router.state.location.search).toBe(MISA_JOURNAL_PATH),
    );
  });

  it('says that someone else chose first (3c)', async () => {
    answerChoice('take-original', { code: EApiErrorCode.MisaEntryHandled }, 409);
    await renderDetail({
      ...orphanMisaEntryDetailFixture,
      allowedActions: [EMisaEntryAction.TakeOriginal],
    });

    await press(TAKE);

    await findToast('Việc này vừa được người khác làm. Hãy tải lại trang');
  });
});
