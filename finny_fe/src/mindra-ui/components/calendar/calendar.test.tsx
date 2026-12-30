import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { Calendar } from '.';

import type { ComponentProps } from 'react';

const renderCalendar = (props: Partial<ComponentProps<typeof Calendar>> = {}) => {
  const onValueChange = vi.fn();
  render(
    <Calendar onValueChange={onValueChange} today="2026-12-07" value="2026-12-15" {...props} />,
  );
  return onValueChange;
};

const getDay = (label: RegExp) => screen.getByRole('gridcell', { name: label });
const getFocusedDay = () => document.activeElement?.getAttribute('data-date');

describe('Calendar', () => {
  describe('display (Figma Calendar)', () => {
    it('shows the month title and the weekdays from Monday', () => {
      renderCalendar();
      const grid = screen.getByRole('grid', { name: 'Tháng 12, 2026' });
      expect(
        within(grid)
          .getAllByRole('columnheader')
          .map((header) => header.textContent),
      ).toEqual(['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']);
    });

    it('marks the selected day and today, and reads each day in full', () => {
      renderCalendar();
      expect([
        getDay(/15 tháng 12, 2026/).getAttribute('aria-selected'),
        getDay(/^Thứ Hai, 7 tháng 12, 2026/).getAttribute('aria-current'),
        getDay(/16 tháng 12, 2026/).getAttribute('aria-selected'),
      ]).toEqual(['true', 'date', 'false']);
    });

    it('fills the weeks with the days around the month, six rows when needed', () => {
      renderCalendar({ value: '2026-08-10' });
      expect([
        screen.getAllByRole('row').length - 1,
        getDay(/31 tháng 7, 2026/).textContent,
      ]).toEqual([6, '31']);
    });
  });

  describe('mouse', () => {
    it('moves between months with the previous and next buttons', async () => {
      renderCalendar();
      await userEvent.click(screen.getByRole('button', { name: 'Tháng sau' }));
      const next = screen.getByRole('grid').getAttribute('aria-label');
      await userEvent.click(screen.getByRole('button', { name: 'Tháng trước' }));
      await userEvent.click(screen.getByRole('button', { name: 'Tháng trước' }));
      expect([next, screen.getByRole('grid').getAttribute('aria-label')]).toEqual([
        'Tháng 1, 2027',
        'Tháng 11, 2026',
      ]);
    });

    it('reports the clicked day as ISO', async () => {
      const onValueChange = renderCalendar();
      await userEvent.click(getDay(/20 tháng 12, 2026/));
      expect(onValueChange.mock.calls).toEqual([['2026-12-20']]);
    });

    it('picks a day of the next month from the grid and shows that month', async () => {
      const onValueChange = renderCalendar();
      await userEvent.click(getDay(/1 tháng 1, 2027/));
      expect([
        onValueChange.mock.calls,
        screen.getByRole('grid').getAttribute('aria-label'),
      ]).toEqual([[['2027-01-01']], 'Tháng 1, 2027']);
    });
  });

  it.each(['UTC', 'America/New_York'])(
    'marks the day of Vietnam as today on a computer set to %s (TASK-1573)',
    (zone) => {
      vi.stubEnv('TZ', zone);
      vi.useFakeTimers({ now: new Date('2027-02-04T17:30:00.000Z'), toFake: ['Date'] });
      render(<Calendar />);
      vi.useRealTimers();
      vi.unstubAllEnvs();

      expect(document.querySelector('[aria-current="date"]')).toHaveAttribute(
        'data-date',
        '2027-02-05',
      );
    },
  );

  describe('keyboard (WAI-ARIA date picker grid)', () => {
    it('reaches the selected day with Tab, moves with the keys and picks with Enter', async () => {
      const onValueChange = renderCalendar();
      await userEvent.tab();
      await userEvent.tab();
      await userEvent.tab();
      const start = getFocusedDay();
      const visited: (string | null | undefined)[] = [];
      const press = async (key: string) => {
        await userEvent.keyboard(key);
        visited.push(getFocusedDay());
      };
      await press('{ArrowRight}');
      await press('{ArrowDown}');
      await press('{Home}');
      await press('{End}');
      await press('{PageDown}');
      await press('{Shift>}{PageDown}{/Shift}');
      await userEvent.keyboard('{Enter}');
      expect([start, visited, onValueChange.mock.calls]).toEqual([
        '2026-12-15',
        ['2026-12-16', '2026-12-23', '2026-12-21', '2026-12-27', '2027-01-27', '2028-01-27'],
        [['2028-01-27']],
      ]);
    });

    it('picks with Space too', async () => {
      const onValueChange = renderCalendar();
      getDay(/15 tháng 12, 2026/).focus();
      await userEvent.keyboard(' ');
      expect(onValueChange.mock.calls).toEqual([['2026-12-15']]);
    });

    it('focuses the selected day on mount when asked (opening from a Date Input)', () => {
      renderCalendar({ autoFocus: true });
      expect(getFocusedDay()).toBe('2026-12-15');
    });

    it('focuses today on mount when nothing is selected', () => {
      renderCalendar({ autoFocus: true, value: null });
      expect(getFocusedDay()).toBe('2026-12-07');
    });
  });

  describe('min and max', () => {
    it('locks the days outside the range', async () => {
      const onValueChange = renderCalendar({ min: '2026-12-05', max: '2026-12-25' });
      await userEvent.click(getDay(/, 4 tháng 12, 2026/));
      await userEvent.click(getDay(/26 tháng 12, 2026/));
      expect([
        getDay(/, 4 tháng 12, 2026/).getAttribute('aria-disabled'),
        onValueChange.mock.calls.length,
      ]).toEqual(['true', 0]);
    });

    it('keeps the keyboard inside the range', async () => {
      renderCalendar({ min: '2026-12-05', max: '2026-12-25', value: '2026-12-05' });
      getDay(/, 5 tháng 12, 2026/).focus();
      await userEvent.keyboard('{ArrowLeft}');
      expect(getFocusedDay()).toBe('2026-12-05');
    });
  });

  it('follows a value changed from outside to its month', () => {
    const { rerender } = render(<Calendar today="2026-12-07" value="2026-12-15" />);
    rerender(<Calendar today="2026-12-07" value="2025-03-10" />);
    expect(screen.getByRole('grid').getAttribute('aria-label')).toBe('Tháng 3, 2025');
  });

  it('keeps the focus where it was when a locked day is pressed', async () => {
    renderCalendar({ min: '2026-12-05', max: '2026-12-25' });
    getDay(/15 tháng 12, 2026/).focus();
    await userEvent.click(getDay(/, 4 tháng 12, 2026/));
    expect(getFocusedDay()).toBe('2026-12-15');
  });

  it('accepts weekday labels that repeat (narrow English labels)', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    renderCalendar({ weekdayLabels: ['M', 'T', 'W', 'T', 'F', 'S', 'S'] });
    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });
});
