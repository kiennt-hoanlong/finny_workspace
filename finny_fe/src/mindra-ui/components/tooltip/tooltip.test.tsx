import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { getCssDeclarations, readCss } from '../../testing';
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

  it.each([
    ['past the right edge', { left: 900, right: 1100, top: 50, bottom: 90 }, '-84px', '0px'],
    ['past the left edge', { left: -20, right: 180, top: 50, bottom: 90 }, '28px', '0px'],
    [
      'past the top, under its trigger',
      { left: 50, right: 250, top: -30, bottom: 10 },
      '0px',
      '78px',
    ],
  ])('of several lines, moves back inside the window: %s', async (_edge, rect, left, top) => {
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1024);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function read(
      this: HTMLElement,
    ) {
      const isTooltip = this.getAttribute('role') === 'tooltip';
      return (isTooltip ? rect : { left: 0, right: 40, top: 16, bottom: 40 }) as DOMRect;
    });
    render(
      <Tooltip isWrapped content="Làm mới danh sách">
        <button type="button">Làm mới</button>
      </Tooltip>,
    );
    await userEvent.hover(screen.getByRole('button'));
    const { marginLeft, marginTop } = screen.getByRole('tooltip').style;
    expect([marginLeft, marginTop]).toEqual([left, top]);
    vi.restoreAllMocks();
  });

  it('appears on keyboard focus and hides on Escape', async () => {
    renderTooltip();
    await userEvent.tab();
    const shown = screen.getByRole('tooltip').hidden;
    await userEvent.keyboard('{Escape}');
    expect([shown, screen.getByRole('tooltip', { hidden: true }).hidden]).toEqual([false, true]);
  });

  it('tells the style sheet where its trigger is, which keeps it inside the window', async () => {
    renderTooltip();
    const trigger = screen.getByRole('button', { name: 'Làm mới' });
    vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue(new DOMRect(940, 300, 40, 20));

    await userEvent.hover(trigger);

    const { style } = screen.getByRole('tooltip');
    expect([style.top, style.left, style.getPropertyValue('--tooltip-left')]).toEqual([
      '300px',
      '960px',
      '960px',
    ]);
    const css = readCss('components/tooltip/tooltip.module.css');
    expect(getCssDeclarations(css, '.tooltip')).toMatchObject({
      'max-width': 'calc(100vw - 2 * var(--tooltip-edge))',
      // Not the `nowrap` of a grid cell or a button around it.
      'white-space': 'normal',
    });
    expect(getCssDeclarations(css, '.top').translate).toContain('var(--tooltip-left)');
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
