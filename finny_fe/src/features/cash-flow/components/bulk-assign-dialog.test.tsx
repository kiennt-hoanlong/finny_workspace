import { useState } from 'react';

import { EApiErrorCode, ECashFlowSkipReason } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  findToast,
  renderWithProviders,
  server,
  signInWith,
  stubModalDialogs,
  supplierCashFlowLineFixture,
  unclassifiedCashFlowLineFixture,
} from '@/test-utils';

import { BulkAssignDialog } from './bulk-assign-dialog';

import type { IBulkAssignCashFlowResult, ICashFlowLineView } from '@finny/shared';

stubModalDialogs();

const BULK_URL = '*/cash-flow-lines/bulk-assign';
const TITLE = 'Gán chỉ tiêu cho các dòng đã chọn';
const LEAVE = 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?';
const HAS_LOCKED = 'Đã chọn 2 dòng. Dòng của kỳ đã khóa sẽ bị bỏ qua';

const ticked = [unclassifiedCashFlowLineFixture, supplierCashFlowLineFixture];
/** The same rows once the list was read again: changed by someone else, their period locked. */
const reread = ticked.map((line) => ({
  ...line,
  version: line.version + 1,
  period: { ...line.period, isLocked: true },
}));

const onAssigned = vi.fn();

const Harness = () => {
  const [lines, setLines] = useState<ICashFlowLineView[] | null>(ticked);
  return (
    <main>
      <button onClick={() => setLines(reread)} type="button">
        read again
      </button>
      <BulkAssignDialog
        lines={lines}
        onClose={() => setLines(null)}
        onForbidden={vi.fn()}
        onAssigned={() => {
          onAssigned();
          setLines(null);
        }}
      />
    </main>
  );
};

const openBox = async (): Promise<void> => {
  renderWithProviders(<Harness />, { locale: 'vi' });
  await screen.findByRole('textbox', { name: 'Lý do' });
};

const press = async (name: string): Promise<void> =>
  userEvent.click(screen.getByRole('button', { name }));

const indicatorBox = () => screen.getByRole('combobox', { name: 'Chỉ tiêu' });

const chooseExcluded = async (): Promise<void> => {
  await userEvent.click(indicatorBox());
  await userEvent.click(await screen.findByRole('option', { name: 'Không tính' }));
};

const answerWith = (result: IBulkAssignCashFlowResult): unknown[] => {
  const sent: unknown[] = [];
  server.use(
    http.post(BULK_URL, async ({ request }) => {
      sent.push(await request.json());
      return HttpResponse.json(result);
    }),
  );
  return sent;
};

describe('BulkAssignDialog', () => {
  beforeEach(() => {
    onAssigned.mockClear();
    signInWith([]);
  });

  it('warns only when a line ticked is in a locked period, locked meanwhile or not', async () => {
    await openBox();
    expect(screen.queryByText(HAS_LOCKED)).not.toBeInTheDocument();

    await press('read again');

    expect(screen.getByText(HAS_LOCKED)).toBeInTheDocument();
  });

  it('asks for the indicator under its box (MSG-CHUNG-15)', async () => {
    const sent = answerWith({ updated: [], skipped: [] });
    await openBox();

    await press('Lưu');

    await waitFor(() =>
      expect(indicatorBox()).toHaveAccessibleDescription('Chưa chọn Chỉ tiêu. Hãy chọn Chỉ tiêu'),
    );
    expect(sent).toEqual([]);
  });

  it('sends the lines as they were ticked, and tells the ones left one by one (5b)', async () => {
    const sent = answerWith({
      updated: [],
      skipped: ticked.map(({ id, entry }) => ({
        id,
        reason: ECashFlowSkipReason.LineStale,
        entryNumber: entry.entryNumber,
        period: null,
        changedByYou: false,
      })),
    });
    await openBox();
    await press('read again');

    await chooseExcluded();
    await press('Lưu');

    await findToast('Đã gán chỉ tiêu cho 0 dòng. Bỏ qua 2 dòng');
    // A line of its own for each entry: the toast keeps the line breaks.
    expect(screen.getByRole('alert')).toHaveTextContent(
      'BT-2027-00014 vừa được người khác sửa, giữ chỉ tiêu cũ BT-2027-00016 vừa được người khác sửa, giữ chỉ tiêu cũ',
    );
    expect(sent).toEqual([
      expect.objectContaining({ items: ticked.map(({ id }) => ({ id, version: 1 })) }),
    ]);
    expect(onAssigned).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('asks before it drops what was chosen (MSG-CHUNG-37)', async () => {
    await openBox();
    await chooseExcluded();

    await press('Hủy');
    const question = await screen.findByRole('dialog', { name: LEAVE });
    await userEvent.click(within(question).getByRole('button', { name: 'Ở lại' }));
    expect(indicatorBox()).toHaveTextContent('Không tính');

    await userEvent.keyboard('{Escape}');
    await press('Vẫn rời đi');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes at once on "Hủy" while nothing was typed', async () => {
    await openBox();

    await press('Hủy');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('tells a save that failed half-way in its own words (MSG-CHUNG-36)', async () => {
    server.use(
      http.post(BULK_URL, () =>
        HttpResponse.json({ code: EApiErrorCode.Internal }, { status: 500 }),
      ),
    );
    await openBox();
    await chooseExcluded();

    await press('Lưu');

    const box = screen.getByRole('dialog', { name: TITLE });
    expect(await within(box).findByRole('alert')).toHaveTextContent(
      'Gán chỉ tiêu không thành công, dữ liệu chưa thay đổi. Hãy thử lại',
    );
    expect(indicatorBox()).toHaveTextContent('Không tính');
    expect(onAssigned).not.toHaveBeenCalled();
  });
});
