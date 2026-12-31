import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { BusyButton } from './busy-button';

describe('BusyButton', () => {
  it('reads its own label and takes a press while idle', async () => {
    const onClick = vi.fn();
    render(
      <BusyButton busyLabel="Đang xử lý…" isBusy={false} onClick={onClick}>
        Xuất
      </BusyButton>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Xuất' }));

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('is dimmed, reads the busy label and takes no press while busy', async () => {
    const onClick = vi.fn();
    render(
      <BusyButton isBusy busyLabel="Đang xử lý…" onClick={onClick}>
        Xuất
      </BusyButton>,
    );

    const button = screen.getByRole('button', { name: 'Đang xử lý…' });
    await userEvent.click(button);

    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(onClick).not.toHaveBeenCalled();
  });

  it('stays disabled when told to, busy or not', () => {
    render(
      <BusyButton disabled busyLabel="Đang xử lý…" isBusy={false}>
        Xuất
      </BusyButton>,
    );

    expect(screen.getByRole('button', { name: 'Xuất' })).toBeDisabled();
  });
});
