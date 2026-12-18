import { GENERAL_JOURNAL_SEARCH_MAX_LENGTH } from '@finny/shared';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { BOOK_SEARCH_DEBOUNCE_MS } from '../search-params';
import { BookSearchInput } from './book-search-input';

const LABEL = 'Tìm theo số chứng từ, diễn giải';

describe('BookSearchInput', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('searches once typing pauses, not at each letter', () => {
    vi.useFakeTimers();
    const onSearch = vi.fn();
    render(<BookSearchInput label={LABEL} onSearch={onSearch} value="" />);
    const box = screen.getByRole('searchbox', { name: LABEL });

    fireEvent.change(box, { target: { value: 'th' } });
    act(() => {
      vi.advanceTimersByTime(BOOK_SEARCH_DEBOUNCE_MS - 1);
    });
    fireEvent.change(box, { target: { value: 'thuê' } });
    act(() => {
      vi.advanceTimersByTime(BOOK_SEARCH_DEBOUNCE_MS - 1);
    });
    expect(onSearch).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onSearch).toHaveBeenCalledExactlyOnceWith('thuê');
  });

  it('searches at once when the box is left', async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    render(<BookSearchInput label={LABEL} onSearch={onSearch} value="" />);

    await user.type(screen.getByRole('searchbox', { name: LABEL }), 'PKT');
    await user.tab();

    expect(onSearch).toHaveBeenCalledWith('PKT');
  });

  it('shows the search of the address, and follows it when it changes elsewhere', () => {
    const { rerender } = render(<BookSearchInput label={LABEL} onSearch={vi.fn()} value="thuê" />);
    expect(screen.getByRole('searchbox', { name: LABEL })).toHaveValue('thuê');

    rerender(<BookSearchInput label={LABEL} onSearch={vi.fn()} value="" />);
    expect(screen.getByRole('searchbox', { name: LABEL })).toHaveValue('');
  });

  it('takes no more than the backend searches by', () => {
    render(<BookSearchInput label={LABEL} onSearch={vi.fn()} value="" />);

    expect(screen.getByRole('searchbox', { name: LABEL })).toHaveAttribute(
      'maxlength',
      String(GENERAL_JOURNAL_SEARCH_MAX_LENGTH),
    );
  });
});
