import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { NetworkError } from '@/lib';
import { renderWithProviders, stubModalDialogs } from '@/test-utils';

import { ChoiceReadNotice, ReadGateDialog } from './read-failure';

import type { IKeptRead } from '@/lib';

const LOST = 'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại';

const makeRead = (view: Partial<IKeptRead<unknown>> = {}): IKeptRead<unknown> => ({
  data: undefined,
  failure: null,
  waiting: null,
  isReading: false,
  retry: vi.fn(),
  ...view,
});
const failed = (error: Error): IKeptRead<unknown> =>
  makeRead({ failure: { error, requestId: undefined, onRetry: vi.fn() } });
const describeError = (error: unknown): string => `Câu của ${String(error)}`;

beforeEach(stubModalDialogs);

describe('ReadGateDialog (FIN-01 mục 6 dòng 17)', () => {
  const renderGate = (reads: IKeptRead<unknown>[]) => {
    const onClose = vi.fn();
    renderWithProviders(
      <ReadGateDialog
        closeLabel="Hủy"
        describeError={describeError}
        onClose={onClose}
        reads={reads}
        title="Thêm dòng"
      />,
      { locale: 'vi' },
    );
    return onClose;
  };

  it('shows its title and a wait while it reads, and closes at once', async () => {
    const onClose = renderGate([makeRead({ waiting: 'reading' })]);
    expect(await screen.findByRole('dialog', { name: 'Thêm dòng' })).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Đang tải…' })).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByRole('button', { name: 'Tải lại' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['held back offline', makeRead({ waiting: 'offline' }), LOST],
    ['lost on the way', failed(new NetworkError()), LOST],
    ['refused', failed(new Error('500')), 'Câu của Error: 500'],
  ])('a read %s says so, and "Tải lại" reads again', async (_what, read, sentence) => {
    renderGate([makeRead({ data: [] }), read]);
    expect(await screen.findByRole('alert')).toHaveTextContent(sentence);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Tải lại' }));
    expect(read.retry).toHaveBeenCalledTimes(1);
  });
});

describe('ChoiceReadNotice (mục 2.3 dòng 7)', () => {
  const renderNotice = (reads: IKeptRead<unknown>[]) =>
    renderWithProviders(<ChoiceReadNotice describeError={describeError} reads={reads} />, {
      locale: 'vi',
    });

  it('says nothing once every choice is read', () => {
    const { container } = renderNotice([makeRead({ data: [] })]);
    expect(container.querySelector('[role]')).toBeNull();
  });

  it('says the choices are being read', async () => {
    renderNotice([makeRead({ waiting: 'reading' })]);
    expect(await screen.findByRole('status')).toHaveTextContent('Đang tải…');
  });

  it('says it is reading once "Tải lại" was pressed, though it read something before', async () => {
    renderNotice([{ ...failed(new Error('403')), isReading: true }]);
    expect(await screen.findByRole('status')).toHaveTextContent('Đang tải…');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('US-06 E42 tells of two failures in one notice', async () => {
    const reads = [failed(new Error('500')), failed(new Error('504'))];
    renderNotice(reads);
    expect(await screen.findAllByRole('alert')).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Tải lại' }));
    reads.forEach(({ retry }) => expect(retry).toHaveBeenCalledTimes(1));
  });
});
