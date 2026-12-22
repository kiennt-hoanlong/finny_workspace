import { act, render, screen } from '@testing-library/react';

import { TOAST_DURATION_MS, ToastProvider } from './toast';
import { useToast } from './toast-context';

import type { TToastTone } from './toast-context';

interface ITriggerProps {
  message: string;
  tone?: TToastTone;
  description?: string;
}

const Trigger = ({ message, tone, description }: ITriggerProps) => {
  const { showToast } = useToast();
  return (
    <button onClick={() => showToast(message, tone, description)} type="button">
      show
    </button>
  );
};

const renderToast = (message = 'Đã lưu pháp nhân MDR', tone?: TToastTone) =>
  render(
    <ToastProvider>
      <Trigger message={message} tone={tone} />
    </ToastProvider>,
  );

describe('ToastProvider', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('announces the sentence as a status', () => {
    renderToast();
    act(() => screen.getByRole('button').click());
    expect(screen.getByRole('status')).toHaveTextContent('Đã lưu pháp nhân MDR');
  });

  it('shows a second line under the sentence (Figma "Toast" Description)', () => {
    render(
      <ToastProvider>
        <Trigger description="Lý do: Sửa BT-2027-00012" message="Đã gửi" />
      </ToastProvider>,
    );
    act(() => screen.getByRole('button').click());
    expect(screen.getByRole('status')).toHaveTextContent('Đã gửiLý do: Sửa BT-2027-00012');
  });

  it('announces a refusal as an alert', () => {
    renderToast('Phòng ban cha PT đang ngừng dùng', 'destructive');
    act(() => screen.getByRole('button').click());
    expect(screen.getByRole('alert')).toHaveTextContent('Phòng ban cha PT đang ngừng dùng');
  });

  it('takes the sentence away after five seconds', () => {
    renderToast();
    act(() => screen.getByRole('button').click());
    act(() => vi.advanceTimersByTime(TOAST_DURATION_MS));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('refuses to run outside the provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => render(<Trigger message="x" />)).toThrow('inside <ToastProvider>');
  });
});
