import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { SplitButton } from './split-button';

const renderSplit = () => {
  const onClick = vi.fn();
  const onMenuClick = vi.fn();
  render(
    <SplitButton menuLabel="Chọn loại phiếu chi" onClick={onClick} onMenuClick={onMenuClick}>
      Chi tiền
    </SplitButton>,
  );
  return { onClick, onMenuClick };
};

describe('SplitButton', () => {
  it('runs the main action from the main part', async () => {
    const { onClick, onMenuClick } = renderSplit();
    await userEvent.click(screen.getByRole('button', { name: 'Chi tiền' }));
    expect([onClick.mock.calls.length, onMenuClick.mock.calls.length]).toEqual([1, 0]);
  });

  it('asks for the menu from the arrow, announced as a menu button', async () => {
    const { onClick, onMenuClick } = renderSplit();
    const arrow = screen.getByRole('button', { name: 'Chọn loại phiếu chi' });
    await userEvent.click(arrow);
    expect([
      arrow.getAttribute('aria-haspopup'),
      onClick.mock.calls.length,
      onMenuClick.mock.calls.length,
    ]).toEqual(['menu', 0, 1]);
  });
});
