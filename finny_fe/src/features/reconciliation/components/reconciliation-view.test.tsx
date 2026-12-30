import {
  composePermissionCode,
  EAuditModule,
  EPermissionAction,
  EReconciliationRunKind,
  ERunDiscrepancyList,
} from '@finny/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  earlierNightlyRunFixture,
  expectDayRefused,
  failedRecalculationRunFixture,
  findReconciliationRunDetailFixture,
  mindraFixture,
  nightlyRunFixture,
  recalculationRunFixture,
  recalculationRunWithRemainderFixture,
  reconciliationRefusalFixtures,
  reconciliationRunHistoryPageFixture,
  reconciliationRunPageFixture,
  renderWithProviders,
  retypeDay,
  runningRecalculationRunFixture,
  server,
  signInWith,
} from '@/test-utils';

import { ReconciliationView } from './reconciliation-view';

// The screen asks about a running recalculation every 3 s: a test does not wait that long.
vi.mock('../queries', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  RECALCULATION_POLL_MS: 20,
}));

const cells = (...actions: EPermissionAction[]) =>
  actions.map((action) => composePermissionCode(EAuditModule.Fin13, action));

const VIEW = cells(EPermissionAction.View);
const CONFIRM = cells(EPermissionAction.View, EPermissionAction.ConfirmDifference);

const RUNS_URL = '*/balance-reconciliation/runs';
const RUN_URL = '*/balance-reconciliation/runs/:id';
const OPEN_URL = '*/balance-reconciliation/open-discrepancies';
const RESOLVE_URL = '*/balance-reconciliation/discrepancies/:id/resolve';
const RECALCULATE_URL = '*/balance-reconciliation/recalculate';

const NOTE = 'Số dư theo đối tượng cộng hai lần khi ghi sổ lại, các dòng bút toán đúng';
const RUNNING_ID = runningRecalculationRunFixture.id;
const NIGHTLY_LINES = 'Dòng chênh lệch của lượt 28/01/2027';

const renderView = (searchParams = '') =>
  renderWithProviders(
    <ReconciliationView
      forbidden={<p>forbidden</p>}
      loading={<p>loading</p>}
      renderError={({ onRetry }) => (
        <button onClick={onRetry} type="button">
          retry
        </button>
      )}
    />,
    { locale: 'vi', searchParams, hasUrlMemory: true },
  );

/** The rows of the table named `name`, header left out, each as the text of its cells. */
const rowsOf = async (name: string): Promise<string[]> => {
  const table = await screen.findByRole('table', { name });
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent)
        .join(' | '),
    );
};

const listOf = (url: string): ERunDiscrepancyList =>
  new URL(url).searchParams.get('list') === ERunDiscrepancyList.Closed
    ? ERunDiscrepancyList.Closed
    : ERunDiscrepancyList.Found;

/**
 * The run that "Tính lại số dư từ sổ" started answers as the run `endsAs` does once `isOver`
 * says so of the number of times it was read, and as a running one until then.
 */
const endRecalculationAs = (endsAs: string, isOver: (reads: number) => boolean): void => {
  let reads = 0;
  server.use(
    http.get<{ id: string }>(RUN_URL, ({ params, request }) => {
      const list = listOf(request.url);
      if (params.id !== RUNNING_ID) {
        return HttpResponse.json(findReconciliationRunDetailFixture(params.id, list));
      }
      reads += 1;
      const source = isOver(reads) ? endsAs : RUNNING_ID;
      return HttpResponse.json({
        ...findReconciliationRunDetailFixture(source, list),
        id: RUNNING_ID,
      });
    }),
  );
};

/** Types the note and confirms "Tính lại số dư từ sổ". */
const recalculate = async (): Promise<void> => {
  await userEvent.type(await screen.findByRole('textbox', { name: 'Ghi chú xử lý' }), NOTE);
  await userEvent.click(screen.getByRole('button', { name: 'Tính lại số dư từ sổ' }));
  const dialog = screen.getByRole('dialog', { name: 'Tính lại số dư từ sổ' });
  expect(dialog).toHaveTextContent(
    'Số dư đang lưu của Mindra ở mọi kỳ, kể cả kỳ đã khóa, sẽ được tính lại từ các dòng bút toán. Không bút toán nào bị sửa.',
  );
  await userEvent.click(within(dialog).getByRole('button', { name: 'Tính lại' }));
};

describe('ReconciliationView', () => {
  it('opens on the newest run and its lines (Figma 736:356150)', async () => {
    signInWith(CONFIRM, mindraFixture);
    renderView();

    expect(screen.getByRole('heading', { level: 1, name: 'Đối soát số dư' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Kế toán' })).toHaveAttribute('href', '/ledger');
    expect(await screen.findByText('Công ty: Mindra')).toBeInTheDocument();
    expect(await screen.findByRole('tab', { name: 'Dòng chưa xử lý · 1' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Lượt đối soát' })).toHaveAttribute(
      'aria-selected',
      'true',
    );

    expect(await rowsOf('Lượt đối soát')).toEqual([
      'Hằng đêm | 28/01/2027 23:00 | 28/01/2027 23:05 | Hệ thống | Xong | 1',
      'Hằng đêm | 27/01/2027 23:00 | 27/01/2027 23:05 | Hệ thống | Xong | 0',
    ]);
    expect(await rowsOf(NIGHTLY_LINES)).toEqual([
      '01/2027 | 331 | DT00150 | 0 | 0 | 35.400.000 | 35.200.000 | 35.400.000 Có | 35.200.000 Có | -200.000 | Chưa xử lý',
    ]);
    expect(screen.getByText('Lượt 28/01/2027 có 1 dòng lệch')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Đã báo qua Lark cho người có quyền Xác nhận chênh lệch và gửi thông báo kiểm soát cho Tổng giám đốc. Kỳ 01/2027 chưa khóa được khi còn dòng lệch.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Mở sổ cái tài khoản 331 kỳ 01/2027' }),
    ).toHaveAttribute(
      'href',
      '/ledger/general-ledger?account=acc-331&from=2027-01-01&to=2027-01-31',
    );
    expect(screen.getByText('Dòng 331 · DT00150 · lệch -200.000')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Số dư đã tự khớp ở lượt sau hoặc đã rõ nguyên nhân: bấm Đánh dấu đã xử lý. Số dư lưu sai: bấm Tính lại số dư từ sổ. Không lập bút toán để bù dòng lệch',
      ),
    ).toBeInTheDocument();
  });

  it('marks only the figures that differ on an open line (QT-56)', async () => {
    signInWith(CONFIRM, mindraFixture);
    renderView();

    const table = await screen.findByRole('table', { name: NIGHTLY_LINES });
    const cellsOfLine = within(within(table).getAllByRole('row')[1] as HTMLElement).getAllByRole(
      'cell',
    );
    const marked = cellsOfLine.filter((cell) => cell.className.includes('mismatch'));
    expect(marked.map((cell) => cell.textContent)).toEqual([
      '35.400.000',
      '35.200.000',
      '35.400.000 Có',
      '35.200.000 Có',
      '-200.000',
    ]);
  });

  it('asks for the note before either button does anything (8a)', async () => {
    signInWith(CONFIRM, mindraFixture);
    let writes = 0;
    server.use(
      http.post(RESOLVE_URL, () => {
        writes += 1;
        return HttpResponse.json({ closedCount: 1 });
      }),
      http.post(RECALCULATE_URL, () => {
        writes += 1;
        return HttpResponse.json(runningRecalculationRunFixture, { status: 201 });
      }),
    );
    renderView();

    await userEvent.click(await screen.findByRole('button', { name: 'Đánh dấu đã xử lý' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Chưa có ghi chú xử lý. Hãy nhập nguyên nhân và cách xử lý',
    );
    expect(screen.getByRole('textbox', { name: 'Ghi chú xử lý' })).toBeInvalid();

    await userEvent.click(screen.getByRole('button', { name: 'Tính lại số dư từ sổ' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(writes).toBe(0);
  });

  // Both buttons need the note: a longer one is refused by either (UC 4.13, bước 8, 9).
  it.each(['Đánh dấu đã xử lý', 'Tính lại số dư từ sổ'])(
    'cuts a note pasted past 1.000 characters, and "%s" sends none longer (MSG-CHUNG-20, 21)',
    async (action) => {
      signInWith(CONFIRM, mindraFixture);
      let writes = 0;
      const answer = () => {
        writes += 1;
        return HttpResponse.json({ closedCount: 1 });
      };
      server.use(http.post(RESOLVE_URL, answer), http.post(RECALCULATE_URL, answer));
      renderView();
      const note = await screen.findByRole('textbox', { name: 'Ghi chú xử lý' });

      await userEvent.click(note);
      await userEvent.paste('a'.repeat(1200));

      expect(
        await screen.findByText(
          'Ghi chú xử lý tối đa 1.000 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại',
        ),
      ).toBeVisible();
      expect(note).toHaveValue('a'.repeat(1000));

      // Past what the box takes, as a script would put it there.
      fireEvent.change(note, { target: { value: 'a'.repeat(1001) } });
      await userEvent.click(screen.getByRole('button', { name: action }));

      const refusal = 'Ghi chú xử lý tối đa 1.000 ký tự. Hãy rút gọn';
      expect(await screen.findByText(refusal)).toBeVisible();
      expect(note).toHaveAccessibleDescription(refusal);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(writes).toBe(0);
    },
  );

  it('marks the line with its note and says how many lines it closed (bước 8)', async () => {
    signInWith(CONFIRM, mindraFixture);
    const sent: unknown[] = [];
    server.use(
      http.post(RESOLVE_URL, async ({ request, params }) => {
        sent.push({ id: params.id, body: await request.json() });
        return HttpResponse.json({ closedCount: 1 });
      }),
    );
    renderView();

    await userEvent.type(await screen.findByRole('textbox', { name: 'Ghi chú xử lý' }), NOTE);
    await userEvent.click(screen.getByRole('button', { name: 'Đánh dấu đã xử lý' }));

    expect(await screen.findByText('Đã đánh dấu đã xử lý 1 dòng chênh lệch')).toBeInTheDocument();
    expect(sent).toEqual([{ id: 'disc-331-open', body: { note: NOTE, storedFileIds: [] } }]);
  });

  it('tells a line someone else closed first', async () => {
    signInWith(CONFIRM, mindraFixture);
    const { status, body } = reconciliationRefusalFixtures.discrepancyAlreadyResolved;
    server.use(http.post(RESOLVE_URL, () => HttpResponse.json(body, { status })));
    renderView();

    await userEvent.type(await screen.findByRole('textbox', { name: 'Ghi chú xử lý' }), NOTE);
    await userEvent.click(screen.getByRole('button', { name: 'Đánh dấu đã xử lý' }));

    expect(
      await screen.findByText('Dòng chênh lệch này vừa được xử lý. Danh sách đã tải lại'),
    ).toBeInTheDocument();
  });

  it('recalculates after the confirmation and opens the run once it is done (Figma 747:53914)', async () => {
    signInWith(CONFIRM, mindraFixture);
    const sent: unknown[] = [];
    server.use(
      http.post(RECALCULATE_URL, async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json(runningRecalculationRunFixture, { status: 201 });
      }),
    );
    endRecalculationAs(recalculationRunFixture.id, (reads) => reads > 1);
    renderView();

    await recalculate();

    expect(
      await screen.findByText('Đã tính lại số dư từ sổ của Mindra, còn 0 dòng lệch'),
    ).toBeInTheDocument();
    expect(sent).toEqual([{ note: NOTE }]);
    expect(
      screen.getByText(
        'Lượt tính lại 29/01/2027 09:12 đã đóng 1 dòng chênh lệch với ghi chú "Đã tính lại từ sổ". Nguyên nhân ghi ở lượt.',
      ),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Lượt tính lại 29/01/2027 09:12' }),
    ).toBeInTheDocument();
    expect(await rowsOf('Dòng chênh lệch đã đóng')).toEqual([
      '01/2027 | 331 | DT00150 | 35.400.000 Có | 35.200.000 Có | -200.000 | Đã xử lý',
    ]);
    expect(screen.getByText('Đã tính lại từ sổ')).toBeInTheDocument();
    expect(screen.getByText('Nguyễn Thu Hà · 29/01/2027 09:13')).toBeInTheDocument();
  });

  it('says a recalculation already runs and starts no second one (QT-76 f)', async () => {
    signInWith(CONFIRM, mindraFixture);
    const { status, body } = reconciliationRefusalFixtures.recalculationRunning;
    const first = { isOver: false };
    let starts = 0;
    server.use(
      http.post(RECALCULATE_URL, () => {
        starts += 1;
        return starts === 1
          ? HttpResponse.json(runningRecalculationRunFixture, { status: 201 })
          : HttpResponse.json(body, { status });
      }),
    );
    endRecalculationAs(recalculationRunFixture.id, () => first.isOver);
    renderView();

    await recalculate();
    expect(await screen.findByText('Đang tính lại số dư từ sổ của Mindra')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Tính lại số dư từ sổ' }));
    await userEvent.click(screen.getByRole('button', { name: 'Tính lại' }));

    expect(
      await screen.findByText('Đang tính lại số dư từ sổ của Mindra. Hãy chờ lượt đang chạy xong'),
    ).toBeInTheDocument();
    expect(starts).toBe(2);
    expect(screen.getByRole('table', { name: NIGHTLY_LINES })).toBeInTheDocument();

    // The first one ends: its result takes the place of the sentence.
    first.isOver = true;
    expect(
      await screen.findByText('Đã tính lại số dư từ sổ của Mindra, còn 0 dòng lệch'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Hãy chờ lượt đang chạy xong/)).not.toBeInTheDocument();
  });

  it.each([
    [
      recalculationRunFixture,
      'Tính lại | 29/01/2027 09:12 | 29/01/2027 09:13 | Nguyễn Thu Hà | Xong | 0',
    ],
    [
      failedRecalculationRunFixture,
      'Tính lại | 29/01/2027 09:12 | 29/01/2027 09:13 | Nguyễn Thu Hà | Lỗi | ',
    ],
  ])(
    'lists a recalculation as ended when it ends before its first read (%#)',
    async (ended, row) => {
      signInWith(CONFIRM, mindraFixture);
      let shown = nightlyRunFixture;
      server.use(
        http.get(RUNS_URL, () =>
          HttpResponse.json({ ...reconciliationRunPageFixture, items: [shown] }),
        ),
        http.post(RECALCULATE_URL, () => {
          shown = runningRecalculationRunFixture;
          return HttpResponse.json(runningRecalculationRunFixture, { status: 201 });
        }),
      );
      endRecalculationAs(ended.id, () => {
        shown = { ...ended, id: RUNNING_ID };
        return true;
      });
      renderView();

      await recalculate();

      await waitFor(async () => expect(await rowsOf('Lượt đối soát')).toEqual([row]));
    },
  );

  it('does not recalculate while a data incident is open (11a; Figma 1475:296504)', async () => {
    signInWith(CONFIRM, mindraFixture);
    const { status, body } = reconciliationRefusalFixtures.ledgerIncidentOpen;
    server.use(http.post(RECALCULATE_URL, () => HttpResponse.json(body, { status })));
    renderView();

    await recalculate();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Chưa tính lại số dư');
    expect(alert).toHaveTextContent(
      'Sổ của Mindra đang lệch mã kiểm tra ở kỳ 01/2027. Hãy xử lý sự cố ở Quản trị › Sự cố sửa dữ liệu trước khi tính lại số dư.',
    );
    expect(screen.getByRole('textbox', { name: 'Ghi chú xử lý' })).toHaveValue(NOTE);
  });

  it('keeps the line and its note when the recalculation fails (11b; Figma 1475:296798)', async () => {
    signInWith(CONFIRM, mindraFixture);
    endRecalculationAs(failedRecalculationRunFixture.id, () => true);
    renderView();

    await recalculate();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Chưa tính lại được số dư');
    expect(alert).toHaveTextContent(
      'Chưa tính lại được số dư, số dư đang lưu không đổi. Hãy thử lại sau ít phút.',
    );
    expect(screen.getByRole('table', { name: NIGHTLY_LINES })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Ghi chú xử lý' })).toHaveValue(NOTE);
  });

  it('shows the lines a recalculation still finds, with the id of the run (12a; Figma 1475:297107)', async () => {
    signInWith(CONFIRM, mindraFixture);
    renderView(`?run=${recalculationRunWithRemainderFixture.id}`);

    expect(await screen.findByText('Đã tính lại nhưng vẫn còn 1 dòng lệch')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Lệch không do số dư đang lưu. Hãy gửi mã lượt cho đội phát triển kiểm tra.',
      ),
    ).toBeInTheDocument();
    expect(await rowsOf('Dòng chênh lệch còn lại')).toEqual([
      '01/2027 | 331 | DT00150 | 35.400.000 Có | 35.200.000 Có | -200.000 | Chưa xử lý',
    ]);
    expect(screen.getByText(recalculationRunWithRemainderFixture.id)).toBeInTheDocument();
    expect(screen.queryByText('Kết quả xử lý')).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Ghi chú xử lý' })).not.toBeInTheDocument();
  });

  it('shows how each closed line of a run was closed, and hides a party whose pay is hidden', async () => {
    signInWith(CONFIRM, mindraFixture);
    renderView(`?run=${earlierNightlyRunFixture.id}`);

    expect(await rowsOf('Dòng chênh lệch của lượt 26/01/2027')).toEqual([
      '01/2027 | 131 | DT00087 | 12.500.000 | 12.000.000 | 0 | 0 | 12.500.000 Nợ | 12.000.000 Nợ | -500.000 | Đã xử lý',
      '01/2027 | 1121 |  | 80.000.000 | 80.000.000 | 30.000.000 | 30.000.000 | 451.000.000 Nợ | 450.000.000 Nợ | -1.000.000 | Đã xử lý',
      '01/2027 | 334 | Nhân viên (đã ẩn) | 0 | 0 | 18.500.000 | 18.000.000 | 18.500.000 Có | 18.000.000 Có | -500.000 | Chưa xử lý',
    ]);
    expect(screen.getByText('Đã đánh dấu đã xử lý')).toBeInTheDocument();
    expect(screen.getByText('Nguyễn Thu Hà · 27/01/2027 09:05')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Số dư theo đối tượng cộng hai lần bút toán BT-2027-00004, đã báo đội phát triển.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Ghi chú xử lý' })).not.toBeInTheDocument();

    await userEvent.click(
      screen
        .getByRole('link', { name: 'Mở sổ cái tài khoản 1121 kỳ 01/2027' })
        .closest('tr') as HTMLElement,
    );
    expect(await screen.findByText('Tự đóng vì lượt sau không còn lệch')).toBeInTheDocument();
    expect(screen.getByText('Hệ thống · 31/01/2027 23:05')).toBeInTheDocument();
    expect(screen.getByText('Dòng 1121 · lệch -1.000.000')).toBeInTheDocument();
  });

  it('only shows the line to someone without "Xác nhận chênh lệch" (7a)', async () => {
    signInWith(VIEW, mindraFixture);
    renderView();

    expect(await screen.findByText('Bạn chỉ có quyền xem')).toBeInTheDocument();
    expect(screen.getByText('Dòng 331 · DT00150 · lệch -200.000 · chỉ xem')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Ghi chú xử lý' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Đánh dấu đã xử lý' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tính lại số dư từ sổ' })).not.toBeInTheDocument();
  });

  it('lists the lines still open on the second tab (Figma 745:26818)', async () => {
    signInWith(CONFIRM, mindraFixture);
    const { router } = renderView();

    await userEvent.click(await screen.findByRole('tab', { name: 'Dòng chưa xử lý · 1' }));

    expect(await rowsOf('Dòng chưa xử lý')).toEqual([
      '01/2027 | 331 | DT00150 | 35.400.000 Có | 35.200.000 Có | -200.000 | Hằng đêm 28/01/2027 | Hằng đêm 28/01/2027 |  | Chưa xử lý',
    ]);
    expect(screen.getByText('Dòng 331 · DT00150 · lệch -200.000')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Ghi chú xử lý' })).toBeInTheDocument();
    expect(screen.queryByRole('table', { name: 'Lượt đối soát' })).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });

  it('opens on the second tab from the link of the "Kế toán" page', async () => {
    signInWith(CONFIRM, mindraFixture);
    renderView('?tab=open');

    expect(await rowsOf('Dòng chưa xử lý')).toHaveLength(1);
    expect(screen.getByRole('tab', { name: 'Dòng chưa xử lý · 1' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('filters the runs and draws a failed run as the design does (Figma 745:27015)', async () => {
    signInWith(CONFIRM, mindraFixture);
    const asked: string[] = [];
    server.use(
      http.get(RUNS_URL, ({ request }) => {
        asked.push(new URL(request.url).search);
        return HttpResponse.json(reconciliationRunHistoryPageFixture);
      }),
    );
    renderView();

    expect(await rowsOf('Lượt đối soát')).toEqual([
      'Khóa kỳ | 02/02/2027 16:30 | 02/02/2027 16:31 | Nguyễn Thu Hà | Xong | 0',
      'Hằng đêm | 01/02/2027 23:00 | 01/02/2027 23:02 | Hệ thống | Lỗi | ',
      'Hằng đêm | 31/01/2027 23:00 | 31/01/2027 23:05 | Hệ thống | Xong | 0',
      'Tính lại | 29/01/2027 09:12 | 29/01/2027 09:13 | Nguyễn Thu Hà | Xong | 0',
      'Hằng đêm | 28/01/2027 23:00 | 28/01/2027 23:05 | Hệ thống | Xong | 1',
    ]);
    expect(screen.getByText('Tổng số: 5 lượt')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Lượt Lỗi: quản trị viên nhận tin việc chạy nền bị hỏng, kế toán trưởng nhận tin Lark nhóm Việc cần xử lý; đêm sau hệ thống chạy lượt mới.',
      ),
    ).toBeInTheDocument();
    // A run without lines shows nothing under the list.
    expect(screen.queryByText('Xử lý chênh lệch')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('combobox', { name: 'Loại lượt' }));
    await userEvent.click(screen.getByRole('option', { name: 'Tính lại' }));
    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Chỉ lượt có dòng lệch chưa xử lý' }),
    );

    await vi.waitFor(() =>
      expect(asked.at(-1)).toBe(
        `?page=1&kind=${EReconciliationRunKind.Recalculation}&openOnly=true`,
      ),
    );
  });

  it('shows what the page gives it when the backend refuses the figures', async () => {
    signInWith(VIEW, mindraFixture);
    server.use(http.get(OPEN_URL, () => HttpResponse.json({ code: 'FORBIDDEN' }, { status: 403 })));
    renderView();

    expect(await screen.findByText('forbidden')).toBeInTheDocument();
  });

  it.each(['', '?from=31/06/2027&to=abc'])(
    'FIN-01 US-08 E95 asks the runs of no day that does not exist, address "%s"',
    async (searchParams) => {
      signInWith(CONFIRM, mindraFixture);
      const asked: string[] = [];
      server.use(
        http.get(RUNS_URL, ({ request }) => {
          asked.push(new URL(request.url).search);
          return HttpResponse.json(reconciliationRunHistoryPageFixture);
        }),
      );
      renderView(searchParams);
      await rowsOf('Lượt đối soát');
      const from = screen.getByRole('textbox', { name: 'Từ ngày' });
      expect(from).toHaveValue('');
      await retypeDay(from, '31/06/2027');

      await expectDayRefused(from, 'Từ ngày', '31/06/2027');
      expect(asked.filter((search) => /from|to=/.test(search))).toEqual([]);

      await retypeDay(from, '30/01/2027');
      await vi.waitFor(() => expect(asked.at(-1)).toContain('from=2027-01-30'));
    },
  );
});
