import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { Playground } from './playground';

const getItems = (regionName: string) =>
  within(screen.getByRole('region', { name: regionName })).getAllByRole('listitem');

describe('Playground', () => {
  afterEach(() => {
    delete document.documentElement.dataset.theme;
  });

  it.each([
    ['Primitives', 82],
    ['Semantic colors', 42],
    ['Spacing', 15],
    ['Radius', 6],
    ['Border width', 4],
    ['Typography', 20],
    ['Shadows', 5],
    ['Icons', 53],
  ])('shows every token of the %s section', (section, count) => {
    render(<Playground />);
    expect(getItems(section)).toHaveLength(count);
  });

  it('paints semantic swatches with the token so overriding a primitive repaints them', () => {
    render(<Playground />);
    const [lightSwatch] = within(screen.getByRole('listitem', { name: 'primary' })).getAllByRole(
      'img',
    );
    // jsdom cannot compute var() inside the background shorthand, so read the declared style.
    expect(lightSwatch).toHaveAttribute('style', 'background: var(--mindra-primary);');
  });

  it('shows Light and Dark swatches side by side', () => {
    render(<Playground />);
    const row = screen.getByRole('listitem', { name: 'primary' });
    expect(within(row).getByText('#0f6396')).toBeInTheDocument();
    expect(within(row).getByText('#73bbf2')).toBeInTheDocument();
  });

  it('shows every Button variant and size in the Components section', () => {
    render(<Playground />);
    const components = screen.getByRole('region', { name: 'Components' });
    expect(within(components).getAllByRole('button', { name: /^Button / })).toHaveLength(18);
  });

  it('opens the sample dialog from the Components section', async () => {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.removeAttribute('open');
    };
    render(<Playground />);
    await userEvent.click(screen.getByRole('button', { name: 'Mở dialog' }));
    expect(screen.getByRole('dialog', { name: 'Xoá chứng từ?' })).toBeInTheDocument();
  });

  it('shows a sample voucher form built from the entry inputs', () => {
    render(<Playground />);
    const components = screen.getByRole('region', { name: 'Components' });
    expect([
      within(components).getByRole('combobox', { name: 'Đối tượng' }),
      within(components).getByRole('textbox', { name: 'Ngày hạch toán' }),
      within(components).getByRole('textbox', { name: 'Số tiền' }),
    ]).toHaveLength(3);
  });

  it('shows a voucher list grid with its toolbar and pagination', () => {
    render(<Playground />);
    const components = screen.getByRole('region', { name: 'Components' });
    expect([
      within(components).getByRole('table', { name: 'Danh sách phiếu chi' }),
      within(components).getByRole('searchbox', { name: 'Tìm chứng từ' }),
      within(components).getByRole('button', { name: 'Trang sau' }),
    ]).toHaveLength(3);
  });

  it('updates the total when an amount of the voucher lines is edited', async () => {
    render(<Playground />);
    const lines = screen.getByRole('table', { name: 'Hạch toán' });
    await userEvent.click(within(lines).getByRole('button', { name: 'Số tiền: 850.000' }));
    const amount = within(lines).getByRole('textbox', { name: 'Số tiền' });
    await userEvent.clear(amount);
    await userEvent.type(amount, '900000{Enter}');
    expect(within(lines).getByText('2.500.000')).toBeInTheDocument();
  });

  it('opens a branch of the chart of accounts', async () => {
    render(<Playground />);
    const accounts = screen.getByRole('table', { name: 'Hệ thống tài khoản' });
    const before = within(accounts).getAllByRole('row').length;
    await userEvent.click(within(accounts).getByRole('button', { name: 'Tài khoản 112' }));
    expect(within(accounts).getAllByRole('row').length).toBeGreaterThan(before);
  });

  it('shows a sample app frame with header, sidebar, KPI tiles and form footer', () => {
    render(<Playground />);
    const blocks = screen.getByRole('region', { name: 'Blocks' });
    expect([
      within(blocks).getByRole('banner').isConnected,
      within(blocks).getByRole('navigation', { name: 'Phân hệ' }).isConnected,
      within(blocks).getAllByRole('group', { name: /^Tổng/ }).length,
      within(blocks).getByRole('button', { name: 'Huỷ' }).isConnected,
    ]).toEqual([true, true, 3, true]);
  });

  it('collapses the sample sidebar from its panel button', async () => {
    render(<Playground />);
    const blocks = screen.getByRole('region', { name: 'Blocks' });
    await userEvent.click(within(blocks).getByRole('button', { name: 'Thu gọn menu' }));
    expect(within(blocks).getByRole('link', { name: 'Tiền mặt' }).textContent).toBe('');
  });

  it('opens the sidebar drawer from the header menu button', async () => {
    render(<Playground />);
    const blocks = screen.getByRole('region', { name: 'Blocks' });
    await userEvent.click(within(blocks).getByRole('button', { name: 'Mở menu' }));
    expect(screen.getByRole('navigation', { name: 'Phân hệ (Mobile)' })).toBeInTheDocument();
  });

  it('labels each icon with its component name', () => {
    render(<Playground />);
    expect(screen.getByText('BanknoteIcon')).toBeInTheDocument();
  });

  it('switches the page theme with the theme button', async () => {
    const user = userEvent.setup();
    render(<Playground />);
    await user.click(screen.getByRole('button', { name: 'Dark theme' }));
    const afterDark = document.documentElement.dataset.theme;
    await user.click(screen.getByRole('button', { name: 'Dark theme' }));
    expect([afterDark, document.documentElement.dataset.theme]).toEqual(['dark', 'light']);
  });

  it('logs the item chosen from the Split Button menu', async () => {
    render(<Playground />);
    const demo = screen.getByRole('group', { name: 'Menu demo' });
    const [arrow] = within(demo).getAllByRole('button', { name: 'Tạo chứng từ khác' });
    if (!arrow) throw new Error('No Split Button in the menu demo');
    await userEvent.click(arrow);
    await userEvent.click(screen.getByRole('menuitem', { name: 'Sao chép chứng từ' }));
    expect(within(demo).getByRole('status')).toHaveTextContent('Sao chép chứng từ');
  });

  it('logs the row action chosen in the voucher list', async () => {
    render(<Playground />);
    await userEvent.click(screen.getByRole('button', { name: 'Xem PC00125' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Xoá' }));
    expect(screen.getByRole('status', { name: 'Log danh sách phiếu chi' })).toHaveTextContent(
      'Xoá PC00125',
    );
  });

  it('switches the entity from the sample header', async () => {
    render(<Playground />);
    await userEvent.click(screen.getByRole('button', { name: 'Chọn đơn vị: CÔNG TY HOÀN LONG' }));
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'CÔNG TY TNHH AN PHÁT' }));
    expect(
      screen.getByRole('button', { name: 'Chọn đơn vị: CÔNG TY TNHH AN PHÁT' }),
    ).toBeInTheDocument();
  });

  it('opens the notifications from the sample header', async () => {
    render(<Playground />);
    await userEvent.click(screen.getByRole('button', { name: 'Thông báo' }));
    expect(screen.getByRole('dialog', { name: 'Thông báo' })).toHaveTextContent(
      'Phiếu chi PC00125 chờ duyệt',
    );
  });

  describe('App Header log', () => {
    const getHeaderLog = () => screen.getByRole('status', { name: 'Log App Header' });

    it('logs the entity chosen in the sample header', async () => {
      render(<Playground />);
      await userEvent.click(screen.getByRole('button', { name: 'Chọn đơn vị: CÔNG TY HOÀN LONG' }));
      await userEvent.click(screen.getByRole('menuitemradio', { name: 'CÔNG TY TNHH AN PHÁT' }));
      expect(getHeaderLog()).toHaveTextContent('Đơn vị: CÔNG TY TNHH AN PHÁT');
    });

    it('logs the item chosen in the account menu', async () => {
      render(<Playground />);
      await userEvent.click(screen.getByRole('button', { name: 'Tài khoản Trần An' }));
      await userEvent.click(screen.getByRole('menuitem', { name: 'Đổi mật khẩu' }));
      expect(getHeaderLog()).toHaveTextContent('Tài khoản: Đổi mật khẩu');
    });

    it('logs marking the notifications read', async () => {
      render(<Playground />);
      await userEvent.click(screen.getByRole('button', { name: 'Thông báo' }));
      await userEvent.click(screen.getByRole('button', { name: 'Đánh dấu đã đọc' }));
      expect(getHeaderLog()).toHaveTextContent('Thông báo: đánh dấu đã đọc');
    });

    it('logs opening all notifications', async () => {
      render(<Playground />);
      await userEvent.click(screen.getByRole('button', { name: 'Thông báo' }));
      await userEvent.click(screen.getByRole('button', { name: 'Xem tất cả thông báo' }));
      expect(getHeaderLog()).toHaveTextContent('Thông báo: xem tất cả');
    });

    it('logs the notification clicked', async () => {
      render(<Playground />);
      await userEvent.click(screen.getByRole('button', { name: 'Thông báo' }));
      await userEvent.click(screen.getByRole('button', { name: /Phiếu chi PC00125 chờ duyệt/ }));
      expect(getHeaderLog()).toHaveTextContent('Thông báo: Phiếu chi PC00125 chờ duyệt');
    });
  });

  describe('Select demo', () => {
    const getDemo = () => screen.getByRole('group', { name: 'Select demo' });

    it('logs the value picked in a Select', async () => {
      render(<Playground />);
      await userEvent.click(within(getDemo()).getByRole('combobox', { name: 'Trạng thái' }));
      await userEvent.click(screen.getByRole('option', { name: 'Đã ghi sổ' }));
      expect(within(getDemo()).getByRole('status')).toHaveTextContent('Trạng thái: posted');
    });

    it('has a Select with a disabled option', async () => {
      render(<Playground />);
      await userEvent.click(within(getDemo()).getByRole('combobox', { name: 'Loại chứng từ' }));
      expect(screen.getByRole('option', { name: 'Giấy báo nợ (khoá)' })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
    });

    it('has a Select with a long list', async () => {
      render(<Playground />);
      await userEvent.click(within(getDemo()).getByRole('combobox', { name: 'Kỳ kế toán' }));
      expect(screen.getAllByRole('option')).toHaveLength(12);
    });

    it('has a Select that takes several choices', async () => {
      render(<Playground />);
      await userEvent.click(within(getDemo()).getByRole('combobox', { name: 'Nhóm đối tác' }));
      await userEvent.click(screen.getByRole('option', { name: 'DV Dịch vụ' }));
      await userEvent.click(screen.getByRole('option', { name: 'TB Thiết bị' }));
      expect(within(getDemo()).getByRole('status')).toHaveTextContent(
        'Log: Nhóm đối tác: DV Dịch vụ, TB Thiết bị',
      );
    });

    it('has an invalid Select', () => {
      render(<Playground />);
      expect(
        within(getDemo()).getByRole('combobox', { name: 'Tài khoản ngân hàng' }),
      ).toHaveAttribute('aria-invalid', 'true');
    });

    it('has a disabled Select', () => {
      render(<Playground />);
      expect(within(getDemo()).getByRole('combobox', { name: 'Đơn vị tính' })).toBeDisabled();
    });
  });

  it('logs the day picked in the calendar demo', async () => {
    render(<Playground />);
    const demo = screen.getByRole('group', { name: 'Calendar demo' });
    const [grid] = within(demo).getAllByRole('grid');
    if (!grid) throw new Error('No calendar in the demo');
    await userEvent.click(within(grid).getByRole('gridcell', { name: /, 20 tháng 12, 2026/ }));
    expect(within(demo).getByRole('status')).toHaveTextContent('2026-12-20');
  });

  it('logs the date picked in the Date Input demo', async () => {
    render(<Playground />);
    const demo = screen.getByRole('group', { name: 'Date Input demo' });
    await userEvent.click(
      within(demo).getByRole('button', { name: 'Chọn ngày chứng từ (có sẵn)' }),
    );
    const calendar = screen.getByRole('dialog', { name: 'Chọn ngày chứng từ (có sẵn)' });
    await userEvent.click(within(calendar).getByRole('gridcell', { name: /, 20 tháng 12, 2026/ }));
    expect(within(demo).getByRole('status')).toHaveTextContent('2026-12-20');
  });

  it('has a disabled Date Input', () => {
    render(<Playground />);
    const demo = screen.getByRole('group', { name: 'Date Input demo' });
    expect(within(demo).getByRole('button', { name: 'Chọn ngày (khoá)' })).toBeDisabled();
  });
});
