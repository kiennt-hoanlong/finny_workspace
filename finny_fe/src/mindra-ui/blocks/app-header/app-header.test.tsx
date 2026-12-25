import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { MenuGroup, MenuItem, MenuSeparator } from '../../components';
import { getCssDeclarations, readCss } from '../../testing';
import {
  AppHeader,
  AppHeaderAvatar,
  AppHeaderDataYear,
  AppHeaderEntity,
  AppHeaderSearch,
} from './app-header';

const css = readCss('blocks/app-header/app-header.module.css');

describe('AppHeader', () => {
  it('lays out the brand, entity, data year, search, actions and account', async () => {
    const onMenuClick = vi.fn();
    const onSearchChange = vi.fn();
    render(
      <AppHeader
        actions={<button type="button">Thông báo</button>}
        brand={<span>Finny</span>}
        dataYear={<AppHeaderDataYear>Năm dữ liệu 2026</AppHeaderDataYear>}
        menuLabel="Mở menu"
        onMenuClick={onMenuClick}
        search={<AppHeaderSearch label="Tìm kiếm" onChange={onSearchChange} />}
        account={
          <AppHeaderAvatar
            initials="NB"
            jobTitle="Kế toán trưởng"
            label="Tài khoản Nguyễn Bình"
            name="Nguyễn Bình"
          >
            <MenuItem>Đăng xuất</MenuItem>
          </AppHeaderAvatar>
        }
        entity={
          <AppHeaderEntity label="Chọn pháp nhân" name="Công ty Hoàn Long">
            <MenuItem>Công ty Hoàn Long</MenuItem>
          </AppHeaderEntity>
        }
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Mở menu' }));
    await userEvent.type(screen.getByRole('searchbox', { name: 'Tìm kiếm' }), 'PC');
    expect([
      screen.getByRole('banner').textContent?.includes('Finny'),
      screen.getByRole('button', { name: 'Chọn pháp nhân: Công ty Hoàn Long' }).textContent,
      screen.getByRole('button', { name: 'Năm dữ liệu 2026' }).isConnected,
      screen.getByRole('button', { name: 'Tài khoản Nguyễn Bình' }).textContent,
      onMenuClick.mock.calls.length,
      onSearchChange.mock.lastCall,
    ]).toEqual([true, 'Công ty Hoàn Long', true, 'NB', 1, ['PC']]);
  });

  it('leaves out the parts it is not given', () => {
    render(<AppHeader brand={<span>Finny</span>} menuLabel="Mở menu" />);
    expect([
      screen.queryByRole('button', { name: 'Mở menu' }),
      screen.queryByRole('searchbox'),
    ]).toEqual([null, null]);
  });

  it('offers a search button where the search box does not fit', async () => {
    const onExpand = vi.fn();
    render(<AppHeaderSearch label="Tìm kiếm" onExpand={onExpand} />);
    await userEvent.click(screen.getByRole('button', { name: 'Tìm kiếm' }));
    expect(onExpand).toHaveBeenCalledTimes(1);
  });

  describe('Entity Switcher', () => {
    const renderEntity = () => {
      const onSelect = vi.fn<(entity: string) => void>();
      render(
        <AppHeaderEntity label="Chọn đơn vị" name="CÔNG TY HOÀN LONG">
          <MenuGroup label="Đơn vị kế toán">
            <MenuItem checked type="radio">
              CÔNG TY HOÀN LONG
            </MenuItem>
            <MenuItem checked={false} onSelect={() => onSelect('An Phát')} type="radio">
              CÔNG TY TNHH AN PHÁT
            </MenuItem>
          </MenuGroup>
          <MenuSeparator />
          <MenuItem>Quản lý đơn vị</MenuItem>
        </AppHeaderEntity>,
      );
      return onSelect;
    };

    it('opens the entities, grouped and with the current one checked', async () => {
      renderEntity();
      await userEvent.click(screen.getByRole('button', { name: 'Chọn đơn vị: CÔNG TY HOÀN LONG' }));
      const group = screen.getByRole('group', { name: 'Đơn vị kế toán' });
      expect(
        within(group)
          .getAllByRole('menuitemradio')
          .map((item) => item.getAttribute('aria-checked')),
      ).toEqual(['true', 'false']);
    });

    it('reports the chosen entity', async () => {
      const onSelect = renderEntity();
      await userEvent.click(screen.getByRole('button', { name: 'Chọn đơn vị: CÔNG TY HOÀN LONG' }));
      await userEvent.click(screen.getByRole('menuitemradio', { name: 'CÔNG TY TNHH AN PHÁT' }));
      expect(onSelect.mock.calls).toEqual([['An Phát']]);
    });
  });

  describe('Account Trigger', () => {
    afterEach(() => vi.restoreAllMocks());

    it('opens the account menu with the profile, lined up with its right edge', async () => {
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function getBox(
        this: HTMLElement,
      ) {
        return this.tagName === 'BUTTON'
          ? new DOMRect(900, 8, 32, 32)
          : new DOMRect(0, 0, 224, 204);
      });
      render(
        <AppHeaderAvatar initials="TA" jobTitle="Kế toán trưởng" label="Tài khoản" name="Trần An">
          <MenuItem>Hồ sơ cá nhân</MenuItem>
          <MenuItem>Đăng xuất</MenuItem>
        </AppHeaderAvatar>,
      );
      await userEvent.click(screen.getByRole('button', { name: 'Tài khoản' }));
      const menu = screen.getByRole('menu', { name: 'Tài khoản' });
      expect([
        menu.textContent?.startsWith('Trần AnKế toán trưởng'),
        within(menu).getAllByRole('menuitem').length,
        menu.style.left,
      ]).toEqual([true, 2, '708px']);
    });

    it('carries a count at its corner, read out by its label', () => {
      render(
        <AppHeaderAvatar badgeCount={2} initials="TA" label="Tài khoản, 2 đề nghị" name="Trần An">
          <MenuItem>Đăng xuất</MenuItem>
        </AppHeaderAvatar>,
      );
      expect(screen.getByRole('button', { name: 'Tài khoản, 2 đề nghị' })).toHaveTextContent(
        /^TA2$/,
      );
    });

    it('rings the avatar while its menu is open (Figma State=Open)', () => {
      expect(getCssDeclarations(css, ".avatar[aria-expanded='true']").outline).toBe(
        'var(--mindra-border-width-2) solid var(--mindra-ring)',
      );
    });
  });

  it('opens its menus 8px below the trigger, as in Figma', () => {
    expect(getCssDeclarations(css, '.popup')['--popup-gap']).toBe('var(--mindra-space-2)');
  });
});
