import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { DateInput } from './date-input';

const getDate = () => screen.getByRole('textbox', { name: 'Ngày hạch toán' });

const renderDate = (onValueChange = vi.fn()) => {
  const view = render(
    <DateInput aria-label="Ngày hạch toán" onValueChange={onValueChange} pickerLabel="Chọn ngày" />,
  );
  return { ...view, onValueChange };
};

describe('DateInput', () => {
  it('adds the slashes and reports the ISO date', async () => {
    const { onValueChange } = renderDate();
    await userEvent.type(getDate(), '04122026');
    expect([getDate(), onValueChange.mock.lastCall]).toEqual([
      expect.objectContaining({ value: '04/12/2026' }),
      ['2026-12-04'],
    ]);
  });

  it('flags a day that does not exist and clears the date it held', async () => {
    const onValueChange = vi.fn();
    render(
      <DateInput
        aria-label="Ngày hạch toán"
        defaultValue="2026-12-04"
        onValueChange={onValueChange}
        pickerLabel="Chọn ngày"
      />,
    );
    await userEvent.clear(getDate());
    await userEvent.type(getDate(), '31022026');
    await userEvent.tab();
    expect([getDate().getAttribute('aria-invalid'), onValueChange.mock.lastCall]).toEqual([
      'true',
      [null],
    ]);
  });

  it('opens the browser date picker from the calendar button', async () => {
    const showPicker = vi.fn();
    HTMLInputElement.prototype.showPicker = showPicker;
    renderDate();
    await userEvent.click(screen.getByRole('button', { name: 'Chọn ngày' }));
    expect(showPicker).toHaveBeenCalledTimes(1);
  });

  it('shows the date picked in the browser picker', () => {
    const { container, onValueChange } = renderDate();
    const picker = container.querySelector('input[type="date"]');
    if (!picker) throw new Error('missing picker');
    fireEvent.change(picker, { target: { value: '2026-12-06' } });
    expect([getDate(), onValueChange.mock.lastCall]).toEqual([
      expect.objectContaining({ value: '06/12/2026' }),
      ['2026-12-06'],
    ]);
  });
});
