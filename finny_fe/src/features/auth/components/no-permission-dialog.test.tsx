import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderWithProviders, stubModalDialogs } from '@/test-utils';

import { NoPermissionDialog } from './no-permission-dialog';

describe('NoPermissionDialog', () => {
  beforeAll(stubModalDialogs);

  it.each([
    ['vi', 'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên', 'Đóng'],
    ['en', 'You do not have permission to do this. Contact your administrator', 'Close'],
  ] as const)(
    'says MSG-CHUNG-01 in %s, with one button (H62, H67)',
    async (locale, text, close) => {
      renderWithProviders(<NoPermissionDialog onClose={vi.fn()} />, { locale });

      expect(await screen.findByRole('dialog', { name: text })).toBeInTheDocument();
      expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([close]);
    },
  );

  it('closes on its button', async () => {
    const onClose = vi.fn();
    renderWithProviders(<NoPermissionDialog onClose={onClose} />, { locale: 'vi' });

    await userEvent.click(await screen.findByRole('button', { name: 'Đóng' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on Escape (E97)', async () => {
    const onClose = vi.fn();
    renderWithProviders(<NoPermissionDialog onClose={onClose} />, { locale: 'vi' });
    await screen.findByRole('dialog');

    await userEvent.keyboard('{Escape}');

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
