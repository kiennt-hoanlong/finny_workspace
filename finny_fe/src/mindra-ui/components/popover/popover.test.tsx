import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { Popover } from '.';

const renderPopover = () => {
  render(
    <Popover label="Thông báo" trigger={<button type="button">Chuông</button>}>
      <p>Không có thông báo mới</p>
      <button type="button">Xem tất cả</button>
    </Popover>,
  );
  return screen.getByRole('button', { name: 'Chuông' });
};

describe('Popover', () => {
  it('announces a closed dialog button', () => {
    const trigger = renderPopover();
    expect([trigger.getAttribute('aria-haspopup'), trigger.getAttribute('aria-expanded')]).toEqual([
      'dialog',
      'false',
    ]);
  });

  it('opens a named, non-modal dialog on click and moves the focus into it', async () => {
    const trigger = renderPopover();
    await userEvent.click(trigger);
    const dialog = screen.getByRole('dialog', { name: 'Thông báo' });
    expect([
      trigger.getAttribute('aria-expanded'),
      dialog.getAttribute('aria-modal'),
      dialog.contains(document.activeElement),
    ]).toEqual(['true', null, true]);
  });

  it('closes on Escape and returns the focus to the trigger', async () => {
    const trigger = renderPopover();
    await userEvent.click(trigger);
    await userEvent.keyboard('{Escape}');
    expect([screen.queryByRole('dialog'), document.activeElement]).toEqual([null, trigger]);
  });

  it('closes on a press outside, and on the trigger again', async () => {
    const trigger = renderPopover();
    await userEvent.click(trigger);
    await userEvent.click(document.body);
    const afterOutside = screen.queryByRole('dialog');
    await userEvent.click(trigger);
    await userEvent.click(trigger);
    expect([afterOutside, screen.queryByRole('dialog')]).toEqual([null, null]);
  });

  it('scrolls only where its content may be taller than the screen', async () => {
    const trigger = <button type="button">Bộ lọc khác</button>;
    const { rerender } = render(
      <Popover isScrollable label="Bộ lọc khác" trigger={trigger}>
        <p>Trạng thái</p>
      </Popover>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Bộ lọc khác' }));
    const dialog = screen.getByRole('dialog', { name: 'Bộ lọc khác' });
    expect(dialog.className).toContain('scrollable');

    rerender(
      <Popover label="Bộ lọc khác" trigger={trigger}>
        <p>Trạng thái</p>
      </Popover>,
    );
    expect(dialog.className).not.toContain('scrollable');
  });

  it('keeps working inside: its buttons can be pressed', async () => {
    const onViewAll = vi.fn();
    render(
      <Popover label="Thông báo" trigger={<button type="button">Chuông</button>}>
        <button onClick={onViewAll} type="button">
          Xem tất cả
        </button>
      </Popover>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Chuông' }));
    await userEvent.click(screen.getByRole('button', { name: 'Xem tất cả' }));
    expect([onViewAll.mock.calls.length, screen.getByRole('dialog')]).toEqual([
      1,
      expect.anything(),
    ]);
  });
});
