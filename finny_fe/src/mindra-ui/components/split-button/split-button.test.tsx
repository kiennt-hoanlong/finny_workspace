import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { getCssDeclarations, readCss } from '../../testing';
import { MenuItem } from '../menu';
import { SplitButton } from './split-button';

import type { TSplitButtonMenuSide } from './split-button';

const css = readCss('components/split-button/split-button.module.css');

const renderSplit = ({
  menuSide,
  disabled,
}: { menuSide?: TSplitButtonMenuSide; disabled?: boolean } = {}) => {
  const onClick = vi.fn();
  const onSelect = vi.fn<(type: string) => void>();
  render(
    <SplitButton
      disabled={disabled}
      menuLabel="Tạo chứng từ khác"
      menuSide={menuSide}
      onClick={onClick}
      menu={
        <>
          <MenuItem onSelect={() => onSelect('invoice')}>Lập từ hoá đơn</MenuItem>
          <MenuItem onSelect={() => onSelect('copy')}>Sao chép chứng từ</MenuItem>
        </>
      }
    >
      Chi tiền
    </SplitButton>,
  );
  return { onClick, onSelect, arrow: screen.getByRole('button', { name: 'Tạo chứng từ khác' }) };
};

describe('SplitButton', () => {
  afterEach(() => vi.restoreAllMocks());

  it('runs the main action from the main part without opening the menu', async () => {
    const { onClick } = renderSplit();
    await userEvent.click(screen.getByRole('button', { name: 'Chi tiền' }));
    expect([onClick.mock.calls.length, screen.queryByRole('menu')]).toEqual([1, null]);
  });

  it('opens its menu from the arrow, named by the arrow', async () => {
    const { arrow, onClick } = renderSplit();
    await userEvent.click(arrow);
    expect([
      screen.getByRole('menu', { name: 'Tạo chứng từ khác' }),
      arrow.getAttribute('aria-expanded'),
      onClick.mock.calls.length,
    ]).toEqual([expect.anything(), 'true', 0]);
  });

  it('runs the chosen menu item and closes the menu', async () => {
    const { arrow, onSelect } = renderSplit();
    await userEvent.click(arrow);
    await userEvent.click(screen.getByRole('menuitem', { name: 'Sao chép chứng từ' }));
    expect([onSelect.mock.calls, screen.queryByRole('menu')]).toEqual([[['copy']], null]);
  });

  it('opens the menu above the button for menuSide="up"', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 300, 127, 32),
    );
    const { arrow } = renderSplit({ menuSide: 'up' });
    await userEvent.click(arrow);
    expect(screen.getByRole('menu').dataset.side).toBe('top');
  });

  it('does not open the menu while disabled', async () => {
    const { arrow } = renderSplit({ disabled: true });
    await userEvent.click(arrow);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('keeps the hover color on the whole button while the menu is open (Figma State=Open)', () => {
    expect([
      getCssDeclarations(css, ".default:has([aria-expanded='true'])").background,
      getCssDeclarations(css, ".outline:has([aria-expanded='true'])").background,
    ]).toEqual([
      'color-mix(in oklch, var(--mindra-primary) 90%, transparent)',
      'var(--mindra-accent)',
    ]);
  });
});
