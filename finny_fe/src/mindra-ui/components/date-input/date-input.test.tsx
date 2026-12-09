import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { getCssDeclarations, readCss } from '../../testing';
import { getTodayIso } from '../calendar';
import { DateInput } from './date-input';

const css = readCss('components/date-input/date-input.module.css');

const getDate = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Ngày hạch toán' });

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

  describe('calendar (Figma Date Input State=Open)', () => {
    const renderWithDate = (defaultValue: string | null, disabled = false) => {
      const onValueChange = vi.fn();
      render(
        <DateInput
          aria-label="Ngày hạch toán"
          defaultValue={defaultValue}
          disabled={disabled}
          onValueChange={onValueChange}
          pickerLabel="Chọn ngày"
        />,
      );
      return onValueChange;
    };
    const getFocusedDay = () => document.activeElement?.getAttribute('data-date');

    it('opens the calendar from the calendar button, on today when the field is empty', async () => {
      renderWithDate(null);
      const button = screen.getByRole('button', { name: 'Chọn ngày' });
      await userEvent.click(button);
      expect([
        button.getAttribute('aria-expanded'),
        screen.getByRole('dialog', { name: 'Chọn ngày' }).contains(document.activeElement),
        getFocusedDay(),
      ]).toEqual(['true', true, getTodayIso()]);
    });

    it('opens with Alt+Arrow Down on the month of its date', async () => {
      renderWithDate('2025-03-15');
      getDate().focus();
      await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
      expect([screen.getByRole('grid').getAttribute('aria-label'), getFocusedDay()]).toEqual([
        'Tháng 3, 2025',
        '2025-03-15',
      ]);
    });

    it('fills the field with the picked day, closes and gives the focus back to the field', async () => {
      const onValueChange = renderWithDate('2026-12-04');
      await userEvent.click(screen.getByRole('button', { name: 'Chọn ngày' }));
      await userEvent.click(screen.getByRole('gridcell', { name: /, 15 tháng 12, 2026/ }));
      expect([
        getDate(),
        onValueChange.mock.calls,
        screen.queryByRole('dialog'),
        document.activeElement,
      ]).toEqual([
        expect.objectContaining({ value: '15/12/2026' }),
        [['2026-12-15']],
        null,
        getDate(),
      ]);
    });

    it('closes on Escape without changing the date, the focus back in the field', async () => {
      const onValueChange = renderWithDate('2026-12-04');
      await userEvent.click(screen.getByRole('button', { name: 'Chọn ngày' }));
      await userEvent.keyboard('{ArrowRight}{Escape}');
      expect([
        getDate().value,
        onValueChange.mock.calls.length,
        screen.queryByRole('dialog'),
        document.activeElement,
      ]).toEqual(['04/12/2026', 0, null, getDate()]);
    });

    it('closes on a press outside without changing the date', async () => {
      const onValueChange = renderWithDate('2026-12-04');
      await userEvent.click(screen.getByRole('button', { name: 'Chọn ngày' }));
      await userEvent.click(document.body);
      expect([screen.queryByRole('dialog'), onValueChange.mock.calls.length]).toEqual([null, 0]);
    });

    it('after a day that does not exist, opens on this month and the picked day clears the error', async () => {
      const onValueChange = renderWithDate(null);
      await userEvent.type(getDate(), '31022026');
      await userEvent.click(screen.getByRole('button', { name: 'Chọn ngày' }));
      const focused = getFocusedDay();
      await userEvent.keyboard('{Enter}');
      expect([
        focused,
        getDate().getAttribute('aria-invalid'),
        onValueChange.mock.lastCall,
      ]).toEqual([getTodayIso(), null, [getTodayIso()]]);
    });

    it('does not open while disabled', async () => {
      renderWithDate('2026-12-04', true);
      await userEvent.click(screen.getByRole('button', { name: 'Chọn ngày' }));
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('rings the field while the calendar is open', () => {
      expect(getCssDeclarations(css, ".field:has([aria-expanded='true'])")['border-color']).toBe(
        'var(--mindra-ring)',
      );
    });
  });
});
