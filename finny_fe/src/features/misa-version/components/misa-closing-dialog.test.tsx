import { EApiErrorCode, ECompanyRole, EMisaEntryLabel, EMisaEntryState } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  accountingOverviewFixture,
  findToast,
  holdWrites,
  makeMisaOpenEntry,
  mindraFixture,
  misaClosingResultFixture,
  misaOpenEntriesFixture,
  renderWithProviders,
  server,
  signInWith,
} from '@/test-utils';

import { MisaClosingDialog } from './misa-closing-dialog';

import type { ICloseMisaPeriodInput, IMisaOpenEntry } from '@finny/shared';
import type { JsonBodyType } from 'msw';

const CLOSE = 'Chốt version MISA';
const NOTHING = 'Chưa có bút toán nào để chốt';
const NEEDS_REVIEW = 'Version gốc của bút toán này đã đổi';

const renderDialog = (over: Partial<Parameters<typeof MisaClosingDialog>[0]> = {}) => {
  signInWith([], mindraFixture);
  const onClose = vi.fn();
  const app = renderWithProviders(
    <main>
      <MisaClosingDialog
        defaultPeriodId="ap-2027-01"
        onClose={onClose}
        periods={accountingOverviewFixture.periods}
        {...over}
      />
    </main>,
    { locale: 'vi' },
  );
  return { ...app, onClose };
};

/** Answers the list of each period with `lists`, and keeps which periods were asked for. */
const answerLists = (lists: Record<string, IMisaOpenEntry[]>) => {
  const asked: (string | null)[] = [];
  server.use(
    http.get('*/misa-closings/open-entries', ({ request }) => {
      const periodId = new URL(request.url).searchParams.get('periodId');
      asked.push(periodId);
      return HttpResponse.json(lists[periodId ?? ''] ?? []);
    }),
  );
  return asked;
};

/** Keeps the closings sent, answered with `body`. */
const answerClosing = (body: JsonBodyType = misaClosingResultFixture, status = 200) => {
  const sent: ICloseMisaPeriodInput[] = [];
  server.use(
    http.post('*/misa-closings', async ({ request }) => {
      sent.push((await request.json()) as ICloseMisaPeriodInput);
      return HttpResponse.json(body, { status });
    }),
  );
  return sent;
};

const refuse = (status: number, code: EApiErrorCode, mentions: string[] = []) =>
  answerClosing({ code, message: 'English', mentions, requestId: 'E20270128-0932' }, status);

const findBox = async (entryNumber: string): Promise<HTMLElement> =>
  screen.findByRole('checkbox', { name: `Để lại ${entryNumber}` });

const mark = async (...entryNumbers: string[]): Promise<void> => {
  const [next, ...rest] = entryNumbers;
  if (!next) return;
  await userEvent.click(await findBox(next));
  await mark(...rest);
};

const press = async (name: string): Promise<void> =>
  userEvent.click(screen.getByRole('button', { name }));

const choosePeriod = async (name: string): Promise<void> => {
  await userEvent.click(screen.getByRole('combobox', { name: 'Kỳ' }));
  await userEvent.click(await screen.findByRole('option', { name }));
};

const rowsOf = (table: HTMLElement): (string | null)[][] =>
  within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .slice(1)
        .map((cell) => cell.textContent),
    );

describe('MisaClosingDialog (UC 4.19)', () => {
  it('lists the entries still open in the period, those that wait for a choice already left open (Figma 1680:304637)', async () => {
    renderDialog();

    const dialog = screen.getByRole('dialog', { name: CLOSE });
    expect(dialog).toHaveAccessibleDescription(
      'Bút toán không để lại sẽ thành Đã chốt, sẵn sàng xuất sang MISA. Kỳ đã khóa vẫn chốt được.',
    );
    const table = await within(dialog).findByRole('table');
    expect(rowsOf(table)).toEqual([
      [
        'BT-2027-00001',
        '12/01/2027',
        'Thuê văn phòng tháng 1',
        '35.200.000',
        'Đã sửa khác version gốc',
      ],
      [
        'BT-2027-00002',
        '15/01/2027',
        'Trả nợ Minh An',
        '25.000.000',
        'Version gốc đã đổi, kiểm lại',
      ],
      ['BT-2027-00004', '20/01/2027', 'Mua máy chủ theo hợp đồng Orbis', '25.500.000', '—'],
      [
        'BT-2027-00003',
        '22/01/2027',
        'Mua văn phòng phẩm',
        '4.000.000',
        'Version gốc đã đổi, kiểm lại',
      ],
      ['BT-2027-00010', '24/01/2027', 'Mua mực in tháng 1', '4.000.000', '—'],
      ['BT-2027-00011', '25/01/2027', 'Đảo BT-2027-00010', '4.000.000', '—'],
    ]);
    const ticked = within(table)
      .getAllByRole('checkbox', { checked: true })
      .map((box) => box.getAttribute('aria-label'));
    expect(ticked).toEqual(['Để lại BT-2027-00002', 'Để lại BT-2027-00003']);
    expect(screen.getByText('Chốt 4 bút toán, để lại 2 bút toán')).toBeInTheDocument();
    expect(
      screen.getByText('Đang hiện 6 trong 6 bút toán chưa chốt của kỳ 01/2027'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xem thêm' })).not.toBeInTheDocument();
  });

  it('does not tick an entry left open the time before: the user says it again', async () => {
    const standing = { state: EMisaEntryState.Open, labels: [EMisaEntryLabel.LeftOpen] };
    answerLists({ 'ap-2027-01': [makeMisaOpenEntry({ standing })] });
    renderDialog();

    expect(await findBox('BT-2027-00004')).not.toBeChecked();
    expect(screen.getByText('Để lại, chưa chốt')).toBeInTheDocument();
  });

  it('counts what is closed and what is left open as the user ticks (bước 3)', async () => {
    renderDialog();

    await mark('BT-2027-00001', 'BT-2027-00004');
    expect(screen.getByText('Chốt 2 bút toán, để lại 4 bút toán')).toBeInTheDocument();
    await mark('BT-2027-00001');

    expect(await findBox('BT-2027-00001')).not.toBeChecked();
    expect(screen.getByText('Chốt 3 bút toán, để lại 3 bút toán')).toBeInTheDocument();
  });

  it('closes all but what is left open, as the list had them, then says so (bước 4)', async () => {
    const sent = answerClosing();
    const { onClose } = renderDialog();

    await mark('BT-2027-00001');
    await press(CLOSE);

    await findToast('Đã chốt version MISA kỳ 01/2027: 3 bút toán, để lại 3 bút toán');
    expect(onClose).toHaveBeenCalledTimes(1);
    const leftOpen = ['mo-1', 'mo-2', 'mo-3'];
    expect(sent).toEqual([
      {
        periodId: 'ap-2027-01',
        entries: misaOpenEntriesFixture.map(({ id, version, originalChanges }) => ({
          id,
          version,
          originalChanges,
          isLeftOpen: leftOpen.includes(id),
        })),
      },
    ]);
  });

  it('closes a locked period as any other', async () => {
    answerLists({ 'ap-2026-12': [makeMisaOpenEntry({ postingDate: '2026-12-20' })] });
    const sent = answerClosing({ periodId: 'ap-2026-12', closedCount: 1, leftOpenCount: 0 });
    renderDialog();

    await choosePeriod('12/2026');
    await findBox('BT-2027-00004');
    await press(CLOSE);

    await findToast('Đã chốt version MISA kỳ 12/2026: 1 bút toán, để lại 0 bút toán');
    expect(sent.map(({ periodId }) => periodId)).toEqual(['ap-2026-12']);
  });

  it('says under the period that it has nothing to close, and opens no list (2a)', async () => {
    answerLists({});
    renderDialog();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Kỳ 01/2027 không có bút toán chưa chốt. Hãy chọn kỳ khác',
    );
    expect(screen.getByRole('combobox', { name: 'Kỳ' })).toHaveAccessibleDescription(
      'Kỳ 01/2027 không có bút toán chưa chốt. Hãy chọn kỳ khác',
    );
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByText(/^Chốt \d/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: CLOSE })).toBeDisabled();
  });

  it('sends nothing while every entry is left open, and says what to do (3a)', async () => {
    const sent = answerClosing();
    renderDialog();

    await mark('BT-2027-00001', 'BT-2027-00004', 'BT-2027-00010', 'BT-2027-00011');
    expect(screen.getByText('Chốt 0 bút toán, để lại 6 bút toán')).toBeInTheDocument();
    await press(CLOSE);

    const notice = screen.getByRole('alert');
    expect(within(notice).getByText(NOTHING)).toBeInTheDocument();
    expect(notice).toHaveTextContent(
      'Hãy bỏ đánh dấu Để lại ở ít nhất một bút toán hoặc kiểm lại bút toán có version gốc đã đổi',
    );
    expect(sent).toEqual([]);

    await mark('BT-2027-00011');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('keeps an entry that waits for a choice left open, and says why (3b)', async () => {
    renderDialog();

    await mark('BT-2027-00002');

    expect(await findBox('BT-2027-00002')).toBeChecked();
    const notice = screen.getByRole('alert');
    expect(within(notice).getByText(NEEDS_REVIEW)).toBeInTheDocument();
    expect(notice).toHaveTextContent('Hãy kiểm lại bút toán trước khi chốt');
    expect(screen.getByText('Chốt 4 bút toán, để lại 2 bút toán')).toBeInTheDocument();
  });

  it.each([
    [
      '4a, someone else changed an entry (MSG-CHUNG-02)',
      409,
      EApiErrorCode.MisaEntryChanged,
      ['BT-2027-00001', 'Nguyễn Minh Khoa', ECompanyRole.ChiefAccountant, '2027-01-28T02:15:00Z'],
      'Bút toán BT-2027-00001 đã được Nguyễn Minh Khoa, Kế toán trưởng, đổi lúc 09:15 28/01/2027. Hãy tải lại trang để xem bản mới nhất',
    ],
    [
      'the same person changed one in another tab (MSG-CHUNG-03)',
      409,
      EApiErrorCode.MisaEntryChangedByYou,
      ['BT-2027-00001', '2027-01-28T02:15:00Z'],
      'Bạn vừa đổi bút toán BT-2027-00001 ở thẻ trình duyệt khác lúc 09:15 28/01/2027. Hãy tải lại trang để xem bản mới nhất',
    ],
    [
      'someone else closed it first (MSG-CHUNG-04)',
      409,
      EApiErrorCode.MisaEntryHandled,
      [],
      'Việc này vừa được người khác làm. Hãy tải lại trang',
    ],
    [
      '1a, the right went meanwhile',
      403,
      EApiErrorCode.PermissionDenied,
      [],
      'Bạn không có quyền chốt version MISA tại Mindra. Hãy liên hệ quản trị viên',
    ],
    [
      '4b, it failed midway',
      500,
      EApiErrorCode.Internal,
      [],
      'Chốt version MISA không thành công, dữ liệu chưa thay đổi. Hãy thử lại',
    ],
    [
      'the log could not be written, so nothing was (FIN-21)',
      500,
      EApiErrorCode.AuditLogWriteFailed,
      [],
      'Không ghi được nhật ký nên thao tác chưa được thực hiện. Hãy thử lại',
    ],
    ['3a, from the server', 422, EApiErrorCode.MisaClosingNothingToClose, [], NOTHING],
    ['3b, from the server', 409, EApiErrorCode.MisaEntryNeedsReview, [], NEEDS_REVIEW],
  ])(
    'keeps the marks and the list, and says why nothing was closed: %s',
    async (_, status, code, mentions, sentence) => {
      const asked = answerLists({ 'ap-2027-01': misaOpenEntriesFixture });
      refuse(status, code, mentions);
      const { onClose } = renderDialog();

      await mark('BT-2027-00001');
      await press(CLOSE);

      expect(within(await screen.findByRole('alert')).getByText(sentence)).toBeInTheDocument();
      expect(await findBox('BT-2027-00001')).toBeChecked();
      expect(onClose).not.toHaveBeenCalled();
      expect(asked).toEqual(['ap-2027-01']);
    },
  );

  it('gives the focus back to the button once the closing is refused', async () => {
    refuse(500, EApiErrorCode.Internal);
    renderDialog();

    await findBox('BT-2027-00001');
    await press(CLOSE);

    await screen.findByRole('alert');
    expect(screen.getByRole('button', { name: CLOSE })).toHaveFocus();
  });

  it('does not speak of "Lưu" when Finny cannot be reached: nothing typed is lost', async () => {
    server.use(http.post('*/misa-closings', () => HttpResponse.error()));
    renderDialog();

    await findBox('BT-2027-00001');
    await press(CLOSE);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Không kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.',
    );
  });

  it('shows a long list 50 at a time, and closes the entries not shown too', async () => {
    const entries = Array.from({ length: 60 }, (_, index) =>
      makeMisaOpenEntry({ id: `long-${index}`, entryNumber: `BT-2027-1${index + 100}` }),
    );
    answerLists({ 'ap-2027-01': entries });
    const sent = answerClosing({ periodId: 'ap-2027-01', closedCount: 60, leftOpenCount: 0 });
    renderDialog();

    await screen.findByText('Đang hiện 50 trong 60 bút toán chưa chốt của kỳ 01/2027');
    expect(screen.getAllByRole('checkbox')).toHaveLength(50);
    expect(screen.getByText('Chốt 60 bút toán, để lại 0 bút toán')).toBeInTheDocument();
    await press('Xem thêm');
    expect(screen.getAllByRole('checkbox')).toHaveLength(60);
    expect(await findBox('BT-2027-1150')).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Xem thêm' })).not.toBeInTheDocument();
    await press(CLOSE);

    await waitFor(() => expect(sent[0]?.entries).toHaveLength(60));
  });

  it('keeps the marks of a period while the user looks at another', async () => {
    answerLists({ 'ap-2027-01': misaOpenEntriesFixture });
    renderDialog();

    await mark('BT-2027-00001');
    await choosePeriod('12/2026');
    await screen.findByText('Kỳ 12/2026 không có bút toán chưa chốt. Hãy chọn kỳ khác');
    await choosePeriod('01/2027');

    expect(await findBox('BT-2027-00001')).toBeChecked();
  });

  it('says why the list could not be read, and reads it on "Tải lại"', async () => {
    server.use(
      http.get('*/misa-closings/open-entries', () => HttpResponse.error(), { once: true }),
    );
    renderDialog();

    await screen.findByText('Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại');
    expect(screen.getByRole('button', { name: CLOSE })).toBeDisabled();
    await press('Tải lại');

    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: CLOSE })).toBeEnabled();
  });

  it('says that the right went since the page was read (1a)', async () => {
    server.use(
      http.get('*/misa-closings/open-entries', () =>
        HttpResponse.json(
          { code: EApiErrorCode.PermissionDenied, message: 'English' },
          { status: 403 },
        ),
      ),
    );
    renderDialog();

    expect(
      await screen.findByText(
        'Bạn không có quyền chốt version MISA tại Mindra. Hãy liên hệ quản trị viên',
      ),
    ).toBeInTheDocument();
  });

  it('asks before the marks are lost, and closes at once without any', async () => {
    const { onClose } = renderDialog();

    await mark('BT-2027-00001');
    await press('Hủy');
    expect(screen.getByText('Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?')).toBeInTheDocument();
    await press('Ở lại');
    expect(onClose).not.toHaveBeenCalled();

    await mark('BT-2027-00001');
    await press('Hủy');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('takes Enter on a box for a press of the button (FIN-01 mục 6 dòng 19 f)', async () => {
    const sent = answerClosing();
    renderDialog();

    const box = await findBox('BT-2027-00011');
    box.focus();
    await userEvent.keyboard('{Enter}');

    await findToast('Đã chốt version MISA kỳ 01/2027: 3 bút toán, để lại 3 bút toán');
    expect(sent).toHaveLength(1);
  });

  it('opens the list of periods on Enter, and closes nothing', async () => {
    const sent = answerClosing();
    renderDialog();

    await findBox('BT-2027-00001');
    screen.getByRole('combobox', { name: 'Kỳ' }).focus();
    await userEvent.keyboard('{Enter}');

    expect(screen.getByRole('option', { name: '12/2026' })).toBeInTheDocument();
    expect(sent).toEqual([]);
  });

  it('holds the period, the marks and the button while it closes', async () => {
    const answer = holdWrites();
    renderDialog();

    await findBox('BT-2027-00001');
    await press(CLOSE);

    expect(await screen.findByRole('button', { name: 'Đang chốt…' })).toBeDisabled();
    expect(screen.getByRole('combobox', { name: 'Kỳ' })).toBeDisabled();
    expect(await findBox('BT-2027-00001')).toBeDisabled();
    answer(misaClosingResultFixture);
    await findToast('Đã chốt version MISA kỳ 01/2027: 3 bút toán, để lại 3 bút toán');
  });
});
