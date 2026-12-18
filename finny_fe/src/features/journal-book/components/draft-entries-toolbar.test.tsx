import { screen, waitFor } from '@testing-library/react';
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
});
