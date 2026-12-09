import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { PageSizeSelect } from '.';
import { getCssDeclarations, readCss } from '../../testing';

const css = readCss('components/page-size-select/page-size-select.module.css');

const renderSelect = () => {
  const onValueChange = vi.fn();
  render(
    <PageSizeSelect
      label="Số dòng/trang"
      onValueChange={onValueChange}
      options={[20, 50, 100, 200]}
      value={50}
    />,
  );
  return { onValueChange, trigger: screen.getByRole('button', { name: 'Số dòng/trang: 50' }) };
};

describe('PageSizeSelect', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows the current page size', () => {
    const { trigger } = renderSelect();
    expect(trigger).toHaveTextContent('50');
  });

  it('opens the sizes above itself, the current one checked', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 600, 72, 32),
    );
    const { trigger } = renderSelect();
    await userEvent.click(trigger);
    const menu = screen.getByRole('menu', { name: 'Số dòng/trang' });
    expect([
      menu.dataset.side,
      screen.getAllByRole('menuitemradio').map((item) => item.getAttribute('aria-checked')),
    ]).toEqual(['top', ['false', 'true', 'false', 'false']]);
  });

  it('reports the chosen size and closes', async () => {
    const { trigger, onValueChange } = renderSelect();
    await userEvent.click(trigger);
    await userEvent.click(screen.getByRole('menuitemradio', { name: '100' }));
    expect([onValueChange.mock.calls, screen.queryByRole('menu')]).toEqual([[[100]], null]);
  });

  it('shows the ring border while open (Figma State=Open)', () => {
    expect(getCssDeclarations(css, ".trigger[aria-expanded='true']")['border-color']).toBe(
      'var(--mindra-ring)',
    );
  });
});
