import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { Menu, MenuGroup, MenuItem, MenuSeparator } from '.';
import { getCssDeclarations, readCss } from '../../testing';

const renderMenu = () => {
  const onSelect = vi.fn<(name: string) => void>();
  const onTriggerClick = vi.fn();
  render(
    <>
      <Menu
        trigger={
          <button onClick={onTriggerClick} type="button">
            Hành động
          </button>
        }
      >
        <MenuGroup label="Chứng từ">
          <MenuItem onSelect={() => onSelect('Sửa')}>Sửa</MenuItem>
          <MenuItem disabled onSelect={() => onSelect('Ghi sổ')}>
            Ghi sổ
          </MenuItem>
          <MenuItem onSelect={() => onSelect('Sao chép')}>Sao chép</MenuItem>
        </MenuGroup>
        <MenuSeparator />
        <MenuItem onSelect={() => onSelect('Xoá')} variant="destructive">
          Xoá
        </MenuItem>
      </Menu>
      <button type="button">Sau</button>
    </>,
  );
  return { onSelect, onTriggerClick, trigger: screen.getByRole('button', { name: 'Hành động' }) };
};

const getFocusedName = () => document.activeElement?.textContent;

describe('Menu', () => {
  describe('opening', () => {
    it('announces a closed menu button', () => {
      const { trigger } = renderMenu();
      expect([
        trigger.getAttribute('aria-haspopup'),
        trigger.getAttribute('aria-expanded'),
      ]).toEqual(['menu', 'false']);
    });

    it('opens on click, named by its trigger, with the first item focused', async () => {
      const { trigger, onTriggerClick } = renderMenu();
      await userEvent.click(trigger);
      expect([
        screen.getByRole('menu', { name: 'Hành động' }).tagName,
        trigger.getAttribute('aria-expanded'),
        getFocusedName(),
        onTriggerClick.mock.calls.length,
      ]).toEqual(['DIV', 'true', 'Sửa', 1]);
    });

    it('opens on Arrow Down with the first item, on Arrow Up with the last', async () => {
      const { trigger } = renderMenu();
      trigger.focus();
      await userEvent.keyboard('{ArrowDown}');
      const first = getFocusedName();
      await userEvent.keyboard('{Escape}');
      await userEvent.keyboard('{ArrowUp}');
      expect([first, getFocusedName()]).toEqual(['Sửa', 'Xoá']);
    });

    it('opens on Enter and on Space', async () => {
      const { trigger } = renderMenu();
      trigger.focus();
      await userEvent.keyboard('{Enter}');
      const onEnter = getFocusedName();
      await userEvent.keyboard('{Escape}');
      await userEvent.keyboard(' ');
      expect([onEnter, getFocusedName()]).toEqual(['Sửa', 'Sửa']);
    });
  });

  describe('keyboard inside the menu', () => {
    it('moves with the arrows, skipping disabled items and wrapping around', async () => {
      const { trigger } = renderMenu();
      await userEvent.click(trigger);
      await userEvent.keyboard('{ArrowDown}');
      const second = getFocusedName();
      await userEvent.keyboard('{ArrowDown}');
      const last = getFocusedName();
      await userEvent.keyboard('{ArrowDown}');
      const wrapped = getFocusedName();
      await userEvent.keyboard('{ArrowUp}');
      expect([second, last, wrapped, getFocusedName()]).toEqual(['Sao chép', 'Xoá', 'Sửa', 'Xoá']);
    });

    it('goes to the last item with End and the first with Home', async () => {
      const { trigger } = renderMenu();
      await userEvent.click(trigger);
      await userEvent.keyboard('{End}');
      const last = getFocusedName();
      await userEvent.keyboard('{Home}');
      expect([last, getFocusedName()]).toEqual(['Xoá', 'Sửa']);
    });

    it('jumps to the item starting with a typed letter', async () => {
      const { trigger } = renderMenu();
      await userEvent.click(trigger);
      await userEvent.keyboard('x');
      const x = getFocusedName();
      await userEvent.keyboard('s');
      expect([x, getFocusedName()]).toEqual(['Xoá', 'Sửa']);
    });
  });

  describe('choosing and closing', () => {
    it('runs the item on Enter, closes and returns the focus to the trigger', async () => {
      const { trigger, onSelect } = renderMenu();
      await userEvent.click(trigger);
      await userEvent.keyboard('{ArrowDown}{Enter}');
      expect([onSelect.mock.calls, screen.queryByRole('menu'), document.activeElement]).toEqual([
        [['Sao chép']],
        null,
        trigger,
      ]);
    });

    it('runs the item on click', async () => {
      const { trigger, onSelect } = renderMenu();
      await userEvent.click(trigger);
      await userEvent.click(screen.getByRole('menuitem', { name: 'Xoá' }));
      expect([onSelect.mock.calls, screen.queryByRole('menu')]).toEqual([[['Xoá']], null]);
    });

    it('ignores a disabled item and stays open', async () => {
      const { trigger, onSelect } = renderMenu();
      await userEvent.click(trigger);
      fireEvent.click(screen.getByRole('menuitem', { name: 'Ghi sổ' }));
      expect([onSelect.mock.calls.length, screen.getByRole('menu')]).toEqual([
        0,
        expect.anything(),
      ]);
    });

    it('takes the focus to a held item, which does nothing and keeps the menu open', async () => {
      const onSelect = vi.fn();
      render(
        <Menu trigger={<button type="button">Hành động</button>}>
          <MenuItem>Sửa</MenuItem>
          <MenuItem isHeld onSelect={onSelect}>
            Xuất ra Excel
          </MenuItem>
        </Menu>,
      );
      await userEvent.click(screen.getByRole('button', { name: 'Hành động' }));
      await userEvent.keyboard('{ArrowDown}');
      const held = screen.getByRole('menuitem', { name: 'Xuất ra Excel' });
      expect(held).toHaveFocus();
      expect(held).toHaveAttribute('aria-disabled', 'true');

      await userEvent.keyboard('{Enter}');
      await userEvent.click(held);

      expect([onSelect.mock.calls.length, screen.getByRole('menu')]).toEqual([
        0,
        expect.anything(),
      ]);
      const css = readCss('components/menu/menu.module.css');
      expect(getCssDeclarations(css, ".item[aria-disabled='true']")).toEqual(
        getCssDeclarations(css, '.item:disabled'),
      );
    });

    it('closes on Escape and returns the focus to the trigger', async () => {
      const { trigger } = renderMenu();
      await userEvent.click(trigger);
      await userEvent.keyboard('{Escape}');
      expect([screen.queryByRole('menu'), document.activeElement]).toEqual([null, trigger]);
    });

    it('closes on Tab and moves on to what follows the trigger', async () => {
      const { trigger } = renderMenu();
      await userEvent.click(trigger);
      await userEvent.tab();
      expect([screen.queryByRole('menu'), getFocusedName()]).toEqual([null, 'Sau']);
    });

    it('closes without choosing when pressing outside', async () => {
      const { trigger, onSelect } = renderMenu();
      await userEvent.click(trigger);
      await userEvent.click(document.body);
      expect([screen.queryByRole('menu'), onSelect.mock.calls.length]).toEqual([null, 0]);
    });

    it('toggles closed when the trigger is pressed again', async () => {
      const { trigger } = renderMenu();
      await userEvent.click(trigger);
      await userEvent.click(trigger);
      expect(screen.queryByRole('menu')).toBeNull();
    });
  });

  it('can be named apart from its trigger', async () => {
    render(
      <Menu label="Số dòng/trang" trigger={<button type="button">50</button>}>
        <MenuItem>20</MenuItem>
      </Menu>,
    );
    await userEvent.click(screen.getByRole('button', { name: '50' }));
    expect(screen.getByRole('menu', { name: 'Số dòng/trang' })).toBeInTheDocument();
  });

  describe('items', () => {
    it('names a group of items by its label', async () => {
      const { trigger } = renderMenu();
      await userEvent.click(trigger);
      expect(
        within(screen.getByRole('group', { name: 'Chứng từ' })).getAllByRole('menuitem'),
      ).toHaveLength(3);
    });

    it('has a separator', async () => {
      const { trigger } = renderMenu();
      await userEvent.click(trigger);
      expect(screen.getByRole('separator')).toBeInTheDocument();
    });

    it('announces single-choice items as checked radios', async () => {
      render(
        <Menu trigger={<button type="button">Số dòng</button>}>
          <MenuItem checked type="radio">
            20
          </MenuItem>
          <MenuItem checked={false} type="radio">
            50
          </MenuItem>
        </Menu>,
      );
      await userEvent.click(screen.getByRole('button', { name: 'Số dòng' }));
      expect(
        screen.getAllByRole('menuitemradio').map((item) => item.getAttribute('aria-checked')),
      ).toEqual(['true', 'false']);
    });

    it('announces on/off items as checkboxes', async () => {
      render(
        <Menu trigger={<button type="button">Cột</button>}>
          <MenuItem checked type="checkbox">
            Diễn giải
          </MenuItem>
        </Menu>,
      );
      await userEvent.click(screen.getByRole('button', { name: 'Cột' }));
      expect(screen.getByRole('menuitemcheckbox', { name: 'Diễn giải' })).toHaveAttribute(
        'aria-checked',
        'true',
      );
    });
  });

  it('keeps 4px from its trigger unless the caller sets --popup-gap', () => {
    const css = readCss('components/menu/menu.module.css');
    expect(getCssDeclarations(css, '.menu').margin).toBe(
      'var(--popup-gap, var(--mindra-space-1)) 0 0',
    );
  });
});
