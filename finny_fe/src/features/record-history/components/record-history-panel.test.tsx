import { useState } from 'react';

import { EApiErrorCode, ERecordHistoryChange } from '@finny/shared';
import { useInfiniteQuery } from '@tanstack/react-query';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { ApiError, NetworkError } from '@/lib';
import { composeHistoryEntry, composeHistoryPage, renderWithProviders } from '@/test-utils';

import { EMPTY_HISTORY_RANGE, HISTORY_PAGES } from '../config';
import { RecordHistoryPanel } from './record-history-panel';

import type { IRecordHistoryEntry } from '@finny/shared';
import type { ComponentProps } from 'react';

import type { IHistoryPage, IHistoryRange, IPaginatedResponse } from '@/lib';

const ONE_CHANGE = composeHistoryPage([
  composeHistoryEntry({ change: ERecordHistoryChange.Locked, actorName: null }),
]);

/** `count` changes, the newest first, each told by its number. */
const composeChanges = (count: number): IRecordHistoryEntry[] =>
  Array.from({ length: count }, (_, index) =>
    composeHistoryEntry({ change: ERecordHistoryChange.Locked, after: String(count - index) }),
  );

type TRead = (
  range: IHistoryRange,
  page: IHistoryPage,
) => Promise<IPaginatedResponse<IRecordHistoryEntry>>;

type TFrame = Pick<ComponentProps<typeof RecordHistoryPanel>, 'title' | 'formatNote'>;

/** The panel as a feature uses it: the range narrows a read of its own. */
const Harness = ({ read, ...frame }: { read: TRead } & TFrame) => {
  const [range, setRange] = useState(EMPTY_HISTORY_RANGE);
  const query = useInfiniteQuery({
    queryKey: ['history', range],
    queryFn: async ({ pageParam }) => read(range, pageParam),
    ...HISTORY_PAGES,
  });
  return (
    <RecordHistoryPanel
      {...frame}
      formatEntry={({ change, after }) => ({ change, before: 'trước', after: String(after) })}
      onRangeChange={setRange}
      query={query}
      range={range}
    />
  );
};

const renderPanel = async (
  read: TRead = async () => ONE_CHANGE,
  locale: 'vi' | 'en' = 'vi',
  frame: TFrame = {},
) => {
  const reads: IHistoryRange[] = [];
  renderWithProviders(
    <Harness
      {...frame}
      read={async (range, page) => {
        reads.push(range);
        return read(range, page);
      }}
    />,
    { locale },
  );
  await waitFor(() => expect(reads).toHaveLength(1));
  return reads;
};

const box = (name: string) => screen.getByRole('textbox', { name });
const type = async (name: string, text: string) => {
  await userEvent.clear(box(name));
  await userEvent.type(box(name), text);
};

describe('RecordHistoryPanel', () => {
  it('shows a table of five columns, the moment in Vietnam time and "Hệ thống" for the system (H33)', async () => {
    await renderPanel();

    const table = await screen.findByRole('table');
    const cellsOf = (role: 'columnheader' | 'cell') =>
      within(table)
        .getAllByRole(role)
        .map(({ textContent }) => textContent);
    expect(cellsOf('columnheader')).toEqual([
      'Thời điểm',
      'Người thao tác',
      'Việc',
      'Trước',
      'Sau',
    ]);
    expect(cellsOf('cell')).toEqual(['12/01/2027 09:00', 'Hệ thống', 'LOCKED', 'trước', 'null']);
    expect(screen.getByText('1 mốc, mới nhất ở trên')).toBeInTheDocument();
  });

  it('narrows to the days typed once Enter is pressed or the box is left, one side or both (H39)', async () => {
    const reads = await renderPanel();
    expect(box('Từ ngày')).toHaveValue('');
    expect(box('Đến ngày')).toHaveValue('');

    await type('Từ ngày', '05/01/2027');
    expect(reads).toHaveLength(1);
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(reads.at(-1)).toEqual({ from: '2027-01-05', to: null }));

    await type('Đến ngày', '06/01/2027');
    await userEvent.tab();
    await waitFor(() => expect(reads.at(-1)).toEqual({ from: '2027-01-05', to: '2027-01-06' }));

    await userEvent.clear(box('Từ ngày'));
    await userEvent.tab();
    await waitFor(() => expect(reads.at(-1)).toEqual({ from: null, to: '2027-01-06' }));
    expect(reads).toHaveLength(4);
  });

  it('narrows at once to a day picked in the calendar', async () => {
    const reads = await renderPanel();
    await type('Từ ngày', '05/01/2027{Enter}');
    await userEvent.click(screen.getAllByRole('button', { name: 'Chọn ngày' })[0] as HTMLElement);
    await userEvent.click(within(screen.getByRole('dialog')).getByText('8'));

    await waitFor(() => expect(reads.at(-1)).toEqual({ from: '2027-01-08', to: null }));
  });

  describe('a range that runs backwards (Bảng 3.8, FIN-21 UC-03 step 2)', () => {
    const DAYS_ORDER = 'Ngày bắt đầu phải trước hoặc bằng ngày kết thúc. Hãy chọn lại';

    it.each([
      ['Đến ngày', '05/01/2027', 'Từ ngày', '10/01/2027', { from: null, to: '2027-01-05' }],
      ['Từ ngày', '10/01/2027', 'Đến ngày', '05/01/2027', { from: '2027-01-10', to: null }],
    ])(
      'filters by no day and shows every change, also when "%s" alone filtered before (R29, E89)',
      async (first, firstDay, second, secondDay, oneSided) => {
        const reads = await renderPanel(async ({ from, to }) =>
          composeHistoryPage(from === null && to === null ? composeChanges(12) : []),
        );
        expect(await screen.findByText('12 mốc, mới nhất ở trên')).toBeInTheDocument();
        await type(first, `${firstDay}{Enter}`);
        await screen.findByText('Không có thay đổi nào trong khoảng ngày đã chọn');
        expect(reads.at(-1)).toEqual(oneSided);

        await type(second, `${secondDay}{Enter}`);

        expect(await screen.findByText('12 mốc, mới nhất ở trên')).toBeInTheDocument();
        expect(screen.getByRole('alert')).toHaveTextContent(DAYS_ORDER);
        expect(box(first)).toHaveValue(firstDay);
        expect(box(second)).toHaveValue(secondDay);
        expect(reads.at(-1)).toEqual({ from: null, to: null });
      },
    );

    it('narrows again once the days are in order, both ends the same day included (R29)', async () => {
      const reads = await renderPanel();
      await type('Đến ngày', '05/01/2027{Enter}');
      await type('Từ ngày', '10/01/2027{Enter}');
      expect(screen.getByRole('alert')).toHaveTextContent(DAYS_ORDER);

      await type('Từ ngày', '05/01/2027{Enter}');

      await waitFor(() => expect(reads.at(-1)).toEqual({ from: '2027-01-05', to: '2027-01-05' }));
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });

  it('keeps the list a day filtered when that day is retyped as one that does not exist (E90)', async () => {
    const reads = await renderPanel();
    await type('Từ ngày', '05/01/2027{Enter}');
    await waitFor(() => expect(reads).toHaveLength(2));

    await type('Từ ngày', '31/06/2027{Enter}');

    expect(screen.getByRole('alert')).toHaveTextContent('Từ ngày không hợp lệ');
    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(reads.at(-1)).toEqual({ from: '2027-01-05', to: null });
    expect(reads).toHaveLength(2);
  });

  it('refuses a day that does not exist under its box, keeping the list (R30, MSG-CHUNG-16)', async () => {
    const reads = await renderPanel();
    await screen.findByRole('table');

    await type('Từ ngày', '31/31/2027{Enter}');

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Từ ngày không hợp lệ. Hãy nhập ngày dạng dd/mm/yyyy',
    );
    expect(box('Từ ngày')).toHaveAttribute('aria-invalid', 'true');
    // The other box alone does not narrow while this one is wrong.
    await type('Đến ngày', '06/01/2027{Enter}');
    expect(reads).toHaveLength(1);
    expect(screen.getByRole('table')).toBeInTheDocument();
  });

  it('says that nothing changed yet, or nothing in the chosen days (E33, E34)', async () => {
    await renderPanel(async () => composeHistoryPage([]));
    expect(await screen.findByText('Chưa có thay đổi nào')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    await type('Từ ngày', '05/01/2027{Enter}');

    expect(
      await screen.findByText('Không có thay đổi nào trong khoảng ngày đã chọn'),
    ).toBeInTheDocument();
    expect(box('Từ ngày')).toHaveValue('05/01/2027');
  });

  it.each([
    [
      'the server failed',
      new ApiError(500, 'failed', { code: EApiErrorCode.Internal }),
      'Đã có lỗi xảy ra. Vui lòng thử lại.',
    ],
    [
      'the network was lost (MSG-CHUNG-35)',
      new NetworkError(),
      'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại',
    ],
    [
      'the View cell was taken away (R26)',
      new ApiError(403, 'refused', { code: EApiErrorCode.PermissionDenied }),
      'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên',
    ],
  ])('says why when %s, with "Tải lại" and no empty sentence (R33)', async (_case, error, text) => {
    let isBroken = true;
    await renderPanel(async () => {
      if (isBroken) throw error;
      return ONE_CHANGE;
    });

    expect(await screen.findByRole('alert')).toHaveTextContent(text);
    expect(screen.queryByText('Chưa có thay đổi nào')).not.toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    isBroken = false;
    await userEvent.click(screen.getByRole('button', { name: 'Tải lại' }));
    expect(await screen.findByRole('table')).toBeInTheDocument();
  });

  describe('"Xem thêm" (FIN-21 UC-03, A1)', () => {
    const more = () => screen.queryByRole('button', { name: 'Xem thêm' });
    const shown = () =>
      screen
        .getAllByRole('row')
        .slice(1)
        .map((row) => within(row).getAllByRole('cell')[4]?.textContent);
    const numbersDown = (from: number, to = 1) =>
      Array.from({ length: from - to + 1 }, (_, index) => String(from - index));

    it.each([
      [20, []],
      [21, [1]],
      [41, [2, 1]],
    ])('shows %i changes 20 at a time, then hides the button (E39)', async (count, oldestShown) => {
      const changes = composeChanges(count);
      await renderPanel(async (_range, { page }) => composeHistoryPage(changes, page));
      expect(await screen.findByText(`${count} mốc, mới nhất ở trên`)).toBeInTheDocument();
      expect(shown()).toEqual(numbersDown(count, count - 19));

      // One press after the other: each adds the older changes under the ones shown.
      await oldestShown.reduce(async (previous, oldest) => {
        await previous;
        await userEvent.click(more() as HTMLElement);
        await waitFor(() => expect(shown()).toEqual(numbersDown(count, oldest)));
      }, Promise.resolve());

      expect(more()).not.toBeInTheDocument();
    });

    it('asks the next pages for what was there when the first was read (E40)', async () => {
      const pages: IHistoryPage[] = [];
      const changes = composeChanges(21);
      await renderPanel(async (_range, page) => {
        pages.push(page);
        return composeHistoryPage(changes, page.page);
      });
      await userEvent.click(await screen.findByRole('button', { name: 'Xem thêm' }));

      await waitFor(() =>
        expect(pages).toEqual([
          { page: 1, limit: 20 },
          { page: 2, limit: 20, upTo: '21-0' },
        ]),
      );
    });

    it('goes back to the newest 20 when the days change', async () => {
      const changes = composeChanges(41);
      await renderPanel(async (_range, { page }) => composeHistoryPage(changes, page));
      await userEvent.click(await screen.findByRole('button', { name: 'Xem thêm' }));
      await waitFor(() => expect(shown()).toHaveLength(40));

      await type('Từ ngày', '05/01/2027{Enter}');

      await waitFor(() => expect(shown()).toHaveLength(20));
      expect(more()).toBeInTheDocument();
    });

    it('keeps the rows read when the next ones cannot be, and asks for them again', async () => {
      const changes = composeChanges(21);
      let isBroken = true;
      await renderPanel(async (_range, { page }) => {
        if (page > 1 && isBroken) throw new NetworkError();
        return composeHistoryPage(changes, page);
      });
      await userEvent.click(await screen.findByRole('button', { name: 'Xem thêm' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại',
      );
      expect(shown()).toHaveLength(20);

      isBroken = false;
      await userEvent.click(screen.getByRole('button', { name: 'Tải lại' }));
      await waitFor(() => expect(shown()).toHaveLength(21));
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('keeps no row once the right to see them is gone (R26)', async () => {
      const changes = composeChanges(21);
      await renderPanel(async (_range, { page }) => {
        if (page > 1) throw new ApiError(403, 'refused', { code: EApiErrorCode.PermissionDenied });
        return composeHistoryPage(changes, page);
      });
      await userEvent.click(await screen.findByRole('button', { name: 'Xem thêm' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên',
      );
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });
  });

  describe('the frame of the screen it is on', () => {
    it('sits in a card under a title, with the note of the screen, once it has a title', async () => {
      await renderPanel(undefined, 'vi', {
        title: 'Lịch sử · MDR',
        formatNote: (count) => `${count} lần đổi`,
      });

      const card = await screen.findByRole('region', { name: 'Lịch sử · MDR' });
      expect(await within(card).findByRole('table')).toBeInTheDocument();
      expect(within(card).getByText('1 lần đổi')).toBeInTheDocument();
      expect(within(card).queryByRole('textbox')).not.toBeInTheDocument();
    });

    it('keeps its title, without a number, while there is nothing to count', async () => {
      await renderPanel(async () => composeHistoryPage([]), 'vi', { title: 'Lịch sử · MDR' });

      const card = await screen.findByRole('region', { name: 'Lịch sử · MDR' });
      expect(await within(card).findByText('Chưa có thay đổi nào')).toBeInTheDocument();
      expect(within(card).queryByText(/mốc/)).not.toBeInTheDocument();
    });

    it('leaves the number out where the screen says the order itself', async () => {
      await renderPanel(undefined, 'vi', { formatNote: null });

      expect(await screen.findByRole('table')).toBeInTheDocument();
      expect(screen.queryByText(/mốc/)).not.toBeInTheDocument();
      expect(screen.queryByRole('region')).not.toBeInTheDocument();
    });
  });

  it('reads in English too (E35)', async () => {
    await renderPanel(undefined, 'en');
    expect(await screen.findByRole('columnheader', { name: 'By' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'System' })).toBeInTheDocument();
    expect(box('From')).toBeInTheDocument();
  });
});
