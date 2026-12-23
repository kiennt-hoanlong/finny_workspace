import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { SEARCH_DEBOUNCE_MS, SearchInput } from './search-input';

const LABEL = 'Tìm theo mã số';
const CUT = 'Ô tìm tối đa 5 ký tự';

const composeInput = (value: string, onSearch = vi.fn()) => (
  <SearchInput cutNote={CUT} label={LABEL} maxLength={5} onSearch={onSearch} value={value} />
);
const getBox = () => screen.getByRole('searchbox', { name: LABEL });

describe('SearchInput', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('searches once typing pauses, not at each letter', () => {
    vi.useFakeTimers();
    const onSearch = vi.fn();
    render(composeInput('', onSearch));

    fireEvent.change(getBox(), { target: { value: '1' } });
    act(() => {
      vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS - 1);
    });
    fireEvent.change(getBox(), { target: { value: '13' } });
    act(() => {
      vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS - 1);
    });
    expect(onSearch).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1);
    });

    expect(onSearch.mock.calls).toEqual([['13']]);
  });

  it('refills the box when the search changes elsewhere, and drops what was pending', () => {
    vi.useFakeTimers();
    const onSearch = vi.fn();
    const { rerender } = render(composeInput('111', onSearch));
    fireEvent.change(getBox(), { target: { value: '1112' } });

    rerender(composeInput('642', onSearch));
    act(() => {
      vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS);
    });

    expect(getBox()).toHaveValue('642');
    expect(onSearch).not.toHaveBeenCalled();
  });

  it('says when a paste was cut', async () => {
    render(composeInput(''));

    await userEvent.click(getBox());
    await userEvent.paste('1234567');

    expect(await screen.findByText(CUT)).toBeInTheDocument();
  });
});
