import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderWithProviders } from '@/test-utils';

import { DraftEntriesToolbar } from './draft-entries-toolbar';

const renderToolbar = (searchParams = '') => {
  const onUrlUpdate = vi.fn<(update: { queryString: string }) => void>();
  renderWithProviders(<DraftEntriesToolbar />, {
    locale: 'vi',
    searchParams,
    hasUrlMemory: true,
    onUrlUpdate,
  });
  const lastUrl = (): string | undefined => onUrlUpdate.mock.lastCall?.[0].queryString;
  return { lastUrl };
};

const findYear = () => screen.findByRole('combobox', { name: 'Năm tài chính' });

describe('DraftEntriesToolbar', () => {
  it('opens on the fiscal year of the current period (Figma 1475:254875)', async () => {
    renderToolbar();

    expect(await findYear()).toHaveTextContent('Năm tài chính 2027');
    expect(screen.getByRole('searchbox', { name: 'Tìm theo số chứng từ, diễn giải' })).toHaveValue(
      '',
    );
  });

  it('offers each fiscal year the company has periods in, newest first', async () => {
    const user = userEvent.setup();
    renderToolbar();

    await user.click(await findYear());

    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Năm tài chính 2027',
      'Năm tài chính 2026',
    ]);
  });

  it('writes the year chosen to the address, and goes back to page 1', async () => {
    const user = userEvent.setup();
    const { lastUrl } = renderToolbar('?page=3');

    await user.click(await findYear());
    await user.click(screen.getByRole('option', { name: 'Năm tài chính 2026' }));

    expect(lastUrl()).toBe('?year=2026');
  });

  it('E35 drops the period of the address when another year is chosen: it is not of that year', async () => {
    const user = userEvent.setup();
    const { lastUrl } = renderToolbar('?year=2027&period=ap-2027-01&status=DRAFT');

    await user.click(await findYear());
    await user.click(screen.getByRole('option', { name: 'Năm tài chính 2026' }));

    // FIN-13 4.7 bước 10: "Kỳ" back to "Tất cả", "Trạng thái" kept.
    expect(lastUrl()).toBe('?year=2026&status=DRAFT');
  });

  it('shows the year and the search the address holds, and writes a new search', async () => {
    const user = userEvent.setup();
    const { lastUrl } = renderToolbar('?year=2026&q=thuê&page=2');

    expect(await findYear()).toHaveTextContent('Năm tài chính 2026');
    const box = screen.getByRole('searchbox');
    expect(box).toHaveValue('thuê');

    await user.clear(box);
    await user.type(box, 'PKT');
    await user.tab();

    await waitFor(() => expect(lastUrl()).toBe('?year=2026&q=PKT'));
  });

  describe('"Bộ lọc khác" (Figma 1475:254875; its panel is not drawn)', () => {
    const openMore = async (user: ReturnType<typeof userEvent.setup>) => {
      await user.click(await screen.findByRole('button', { name: 'Bộ lọc khác' }));
      return screen.findByRole('dialog', { name: 'Bộ lọc khác' });
    };

    it('offers "Kỳ": every period, or one period of the fiscal year chosen', async () => {
      const user = userEvent.setup();
      renderToolbar('?year=2026');
      const panel = await openMore(user);

      await user.click(within(panel).getByRole('combobox', { name: 'Kỳ' }));

      expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
        'Tất cả',
        '12/2026',
      ]);
    });

    it('E35 shows the period the address names, and writes the one chosen', async () => {
      const user = userEvent.setup();
      const { lastUrl } = renderToolbar('?year=2026&period=ap-2026-12&status=DRAFT&page=2');
      const panel = await openMore(user);
      const field = within(panel).getByRole('combobox', { name: 'Kỳ' });
      expect(field).toHaveTextContent('12/2026');

      await user.click(field);
      await user.click(screen.getByRole('option', { name: 'Tất cả' }));

      // FIN-13 4.7 bước 10: "Trạng thái" is a field of its own and stays.
      expect(lastUrl()).toBe('?year=2026&status=DRAFT');
    });

    it('E35 offers "Trạng thái": "Tất cả", "Nháp", "Đã hủy", and shows the one of the address', async () => {
      const user = userEvent.setup();
      const { lastUrl } = renderToolbar('?year=2026&status=DRAFT');
      const panel = await openMore(user);
      const field = within(panel).getByRole('combobox', { name: 'Trạng thái' });
      expect(field).toHaveTextContent('Nháp');

      await user.click(field);
      expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
        'Tất cả',
        'Nháp',
        'Đã hủy',
      ]);
      await user.click(screen.getByRole('option', { name: 'Đã hủy' }));

      expect(lastUrl()).toBe('?year=2026&status=CANCELLED');
    });
  });
});
