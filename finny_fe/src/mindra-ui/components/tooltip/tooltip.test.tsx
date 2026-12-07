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

  it('can name its trigger instead of describing it (icon-only buttons)', () => {
    render(
      <Tooltip as="label" content="Làm mới danh sách">
        {/* Icon-only on purpose: the tooltip is the only name. */}
        {/* eslint-disable-next-line jsx-a11y/control-has-associated-label */}
        <button type="button">
          <svg aria-hidden="true" />
        </button>
      </Tooltip>,
    );
    expect(
      screen.getByRole('button', { name: 'Làm mới danh sách' }),
    ).not.toHaveAccessibleDescription();
  });

  it('keeps the descriptions the trigger already has', () => {
    render(
      <>
        <span id="hint">Phím tắt F5</span>
        <Tooltip content="Làm mới danh sách">
          <button aria-describedby="hint" type="button">
            Làm mới
          </button>
        </Tooltip>
      </>,
    );
    expect(screen.getByRole('button', { name: 'Làm mới' })).toHaveAccessibleDescription(
      'Phím tắt F5 Làm mới danh sách',
    );
  });
});
