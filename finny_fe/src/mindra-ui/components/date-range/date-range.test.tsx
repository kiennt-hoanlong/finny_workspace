import { useState } from 'react';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { DateRange } from './date-range';

import type { IDateRange } from './date-range';

const EMPTY: IDateRange = { from: null, to: null };

const Harness = ({
  onChange,
  initial = EMPTY,
}: {
  onChange: (value: IDateRange) => void;
  initial?: IDateRange;
}) => {
  const [value, setValue] = useState<IDateRange>(initial);
  return (
    <DateRange
      fromLabel="Từ ngày"
      invalidText={(label) => `${label} không hợp lệ`}
      pickerLabel="Chọn ngày"
      toLabel="Đến ngày"
      value={value}
      onValueChange={(next) => {
        setValue(next);
        onChange(next);
      }}
    />
  );
};

describe('DateRange', () => {
  it('labels both boxes', () => {
    render(<Harness onChange={() => undefined} />);

    expect(screen.getByRole('textbox', { name: 'Từ ngày' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Đến ngày' })).toBeInTheDocument();
  });

  it('hands over the first day typed, the other end left open', async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await userEvent.type(screen.getByRole('textbox', { name: 'Từ ngày' }), '01/01/2027');
    await userEvent.tab();

    expect(onChange).toHaveBeenLastCalledWith({ from: '2027-01-01', to: null });
  });

  describe('a day that does not exist (FIN-01 US-07 E31)', () => {
    const getFrom = () => screen.getByRole('textbox', { name: 'Từ ngày' });

    it('keeps the text in the box, says so once it is left, and hands over no such day', async () => {
      const onChange = vi.fn();
      render(<Harness onChange={onChange} />);
      await userEvent.type(getFrom(), '31/06/2027');
      expect(screen.queryByText('Từ ngày không hợp lệ')).not.toBeInTheDocument();
      await userEvent.tab();

      expect(screen.getByText('Từ ngày không hợp lệ')).toBeInTheDocument();
      expect(getFrom()).toHaveValue('31/06/2027');
      expect(getFrom()).toHaveAttribute('aria-invalid', 'true');
      expect(getFrom()).toHaveAccessibleDescription('Từ ngày không hợp lệ');
      expect(onChange).not.toHaveBeenCalled();
    });

    it('opens the end it narrowed, once, while another day is typed over', async () => {
      const onChange = vi.fn();
      render(<Harness initial={{ from: '2027-01-01', to: '2027-01-31' }} onChange={onChange} />);
      await userEvent.type(getFrom(), '{Backspace}{Backspace}{Backspace}');
      expect(getFrom()).toHaveValue('01/01/2');
      expect(onChange.mock.calls).toEqual([[{ from: null, to: '2027-01-31' }]]);
    });

    it('drops the sentence once the day is real or the box is empty', async () => {
      const onChange = vi.fn();
      render(<Harness onChange={onChange} />);
      await userEvent.type(getFrom(), '31/06/2027');
      await userEvent.tab();
      await userEvent.clear(getFrom());
      await userEvent.type(getFrom(), '30/06/2027');
      await userEvent.tab();
      expect(screen.queryByText('Từ ngày không hợp lệ')).not.toBeInTheDocument();
      expect(getFrom()).not.toHaveAttribute('aria-invalid');
      expect(onChange.mock.calls).toEqual([[{ from: '2027-06-30', to: null }]]);
    });

    it('follows the day its owner sets, with no text left behind (FIN-03 US-01 E14)', async () => {
      const props = {
        fromLabel: 'Từ ngày',
        toLabel: 'Đến ngày',
        pickerLabel: 'Chọn ngày',
        invalidText: (label: string) => `${label} không hợp lệ`,
        onValueChange: () => undefined,
      };
      const { rerender } = render(<DateRange {...props} value={EMPTY} />);
      await userEvent.type(getFrom(), '31/06/2027');
      await userEvent.tab();
      rerender(<DateRange {...props} value={{ from: '2027-01-05', to: null }} />);
      expect(getFrom()).toHaveValue('05/01/2027');
      rerender(<DateRange {...props} value={EMPTY} />);
      expect(getFrom()).toHaveValue('');
      expect(screen.queryByText('Từ ngày không hợp lệ')).not.toBeInTheDocument();
    });
  });
});
