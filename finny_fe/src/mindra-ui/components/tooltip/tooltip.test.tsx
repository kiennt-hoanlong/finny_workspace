import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { Tooltip } from './tooltip';

const renderTooltip = () =>
  render(
    <Tooltip content="Làm mới danh sách">
      <button type="button">Làm mới</button>
    </Tooltip>,
  );

describe('Tooltip', () => {
  it('describes its trigger', () => {
    renderTooltip();
    expect(screen.getByRole('button', { name: 'Làm mới' })).toHaveAccessibleDescription(
      'Làm mới danh sách',
    );
  });

  it('appears on hover and hides when the pointer leaves', async () => {
    renderTooltip();
    const trigger = screen.getByRole('button', { name: 'Làm mới' });
    await userEvent.hover(trigger);
    const shown = screen.getByRole('tooltip').hidden;
    await userEvent.unhover(trigger);
    expect([shown, screen.getByRole('tooltip', { hidden: true }).hidden]).toEqual([false, true]);
  });

  it('appears on keyboard focus and hides on Escape', async () => {
    renderTooltip();
    await userEvent.tab();
    const shown = screen.getByRole('tooltip').hidden;
    await userEvent.keyboard('{Escape}');
    expect([shown, screen.getByRole('tooltip', { hidden: true }).hidden]).toEqual([false, true]);
  });

  it('can sit on the right of its trigger (collapsed sidebar)', () => {
    const { container } = render(
      <>
        <Tooltip content="A">
          <button type="button">a</button>
        </Tooltip>
        <Tooltip content="B" side="right">
          <button type="button">b</button>
        </Tooltip>
      </>,
    );
    const [top, right] = [...container.querySelectorAll('[role="tooltip"]')];
    expect(right?.className).not.toBe(top?.className);
  });
});
