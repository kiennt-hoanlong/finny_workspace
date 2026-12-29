import { useState } from 'react';

import { act, render, screen, within } from '@testing-library/react';

import { TOAST_DURATION_MS, ToastOutlet, ToastProvider } from './toast';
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

  describe('with a dialog open that lends it a place', () => {
    /** "Lưu" says that it is done; the dialog closes with it unless `isKept`. */
    const Screen = ({ isKept }: { isKept: boolean }) => {
      const { showToast } = useToast();
      const [isOpen, setIsOpen] = useState(true);
      const save = (): void => {
        showToast('Đã thêm nhóm VT');
        setIsOpen(isKept);
      };
      return isOpen ? (
        <div role="dialog">
          <ToastOutlet />
          <button onClick={save} type="button">
            Lưu
          </button>
          <button onClick={() => setIsOpen(false)} type="button">
            Đóng
          </button>
        </div>
      ) : null;
    };
    const renderScreen = (isKept: boolean) =>
      render(
        <ToastProvider>
          <Screen isKept={isKept} />
        </ToastProvider>,
      );
    const press = (name: string): void => act(() => screen.getByRole('button', { name }).click());

    it('stands in the dialog, which covers the page', () => {
      renderScreen(true);
      press('Lưu');
      expect(within(screen.getByRole('dialog')).getByRole('status')).toHaveTextContent(
        'Đã thêm nhóm VT',
      );
    });

    it('stands in the page once the dialog closes, for the rest of the five seconds', () => {
      renderScreen(true);
      press('Lưu');
      act(() => vi.advanceTimersByTime(TOAST_DURATION_MS - 1000));
      press('Đóng');
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.getByRole('status')).toHaveTextContent('Đã thêm nhóm VT');

      act(() => vi.advanceTimersByTime(1000));
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });

    it('stands in the dialog on top, then in the one under it, whichever opened last', () => {
      /** A dialog, opened over the page while the sentence shows, and another over that one. */
      const Stack = () => {
        const { showToast } = useToast();
        const [depth, setDepth] = useState(0);
        return (
          <>
            <button onClick={() => showToast('Đã thêm nhóm VT')} type="button">
              Lưu
            </button>
            <button onClick={() => setDepth(depth + 1)} type="button">
              Mở
            </button>
            <button onClick={() => setDepth(depth - 1)} type="button">
              Đóng
            </button>
            {depth > 0 ? (
              <div aria-label="1" role="dialog">
                <ToastOutlet />
              </div>
            ) : null}
            {depth > 1 ? (
              <div aria-label="2" role="dialog">
                <ToastOutlet />
              </div>
            ) : null}
          </>
        );
      };
      render(
        <ToastProvider>
          <Stack />
        </ToastProvider>,
      );
      const placeOf = () => screen.getByRole('status').closest('[role="dialog"]')?.ariaLabel;
      press('Lưu');
      const places = [placeOf()];
      ['Mở', 'Mở', 'Đóng', 'Đóng'].forEach((name) => {
        press(name);
        places.push(placeOf());
      });

      expect(places).toEqual([undefined, '1', '2', '1', undefined]);
    });

    it('stands in the page when the dialog closes with the write', () => {
      renderScreen(false);
      press('Lưu');
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.getByRole('status')).toHaveTextContent('Đã thêm nhóm VT');
    });
  });

  it('refuses to run outside the provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => render(<Trigger message="x" />)).toThrow('inside <ToastProvider>');
  });
});
