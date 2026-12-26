import { screen } from '@testing-library/react';

import { renderWithProviders } from '@/test-utils';

import { AuthScreen } from './auth-screen';

describe('AuthScreen', () => {
  it('names the screen and puts its form in the main area, with the language switch', () => {
    renderWithProviders(
      <AuthScreen subtitle="qc@mindra.vn" title="Đổi mật khẩu">
        <p>form</p>
      </AuthScreen>,
      { locale: 'vi' },
    );

    const main = screen.getByRole('main');
    expect(screen.getByRole('heading', { level: 1, name: 'Đổi mật khẩu' })).toBeInTheDocument();
    expect(main).toContainElement(screen.getByText('qc@mindra.vn'));
    expect(main).toContainElement(screen.getByText('form'));
    expect(main).toContainElement(screen.getByRole('group', { name: 'Ngôn ngữ' }));
    expect(screen.getByRole('complementary')).toHaveTextContent(
      'Kế toán nội bộ cho các pháp nhân của Hoàn Long',
    );
  });
});
