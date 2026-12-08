import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { SidebarDrawer } from './sidebar-drawer';

const handleEscape = (event: KeyboardEvent) => {
  if (event.key === 'Escape') {
    document
      .querySelector('dialog[open]')
      ?.dispatchEvent(new Event('cancel', { cancelable: true }));
  }
};

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
  document.addEventListener('keydown', handleEscape);
});

afterAll(() => document.removeEventListener('keydown', handleEscape));

describe('SidebarDrawer', () => {
  it('opens the sidebar as a modal drawer and asks to close on Escape', async () => {
    const onOpenChange = vi.fn();
    render(
      <SidebarDrawer open label="Menu" onOpenChange={onOpenChange}>
        <a href="/cash">Tiền mặt</a>
      </SidebarDrawer>,
    );
    const drawer = screen.getByRole('dialog', { name: 'Menu' });
    await userEvent.keyboard('{Escape}');
    expect([drawer.textContent, onOpenChange.mock.calls]).toEqual(['Tiền mặt', [[false]]]);
  });

  it('is not in the page while closed', () => {
    render(
      <SidebarDrawer label="Menu" onOpenChange={vi.fn()} open={false}>
        x
      </SidebarDrawer>,
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
