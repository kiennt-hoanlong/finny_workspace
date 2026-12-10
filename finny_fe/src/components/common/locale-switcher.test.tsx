import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useTranslation } from 'react-i18next';

import { LocaleSync } from '@/i18n';
import { renderWithProviders } from '@/test-utils';

import { LocaleSwitcher } from './locale-switcher';

const NotFoundTitle = () => {
  const { t } = useTranslation('common');
  return <p>{t('notFound.title')}</p>;
};

const renderSwitcher = () =>
  renderWithProviders(
    <>
      <LocaleSync />
      <LocaleSwitcher />
      <NotFoundTitle />
    </>,
    { locale: 'en' },
  );

describe('LocaleSwitcher', () => {
  beforeEach(() => {
    document.cookie = 'NEXT_LOCALE=; Max-Age=0; Path=/';
  });

  it('marks the current language as pressed', () => {
    renderSwitcher();
    expect(screen.getByRole('button', { name: 'en' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('names the group in the current language', async () => {
    renderSwitcher();
    expect(screen.getByRole('group', { name: 'Language' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'vi' }));
    expect(await screen.findByRole('group', { name: 'Ngôn ngữ' })).toBeInTheDocument();
  });

  it('switches the UI language in place', async () => {
    renderSwitcher();
    await userEvent.click(screen.getByRole('button', { name: 'vi' }));
    expect(await screen.findByText('Không tìm thấy trang')).toBeInTheDocument();
  });

  it('persists the choice and updates <html lang>', async () => {
    renderSwitcher();
    await userEvent.click(screen.getByRole('button', { name: 'vi' }));
    await waitFor(() => expect(document.documentElement.lang).toBe('vi'));
    expect(document.cookie).toContain('NEXT_LOCALE=vi');
  });
});
