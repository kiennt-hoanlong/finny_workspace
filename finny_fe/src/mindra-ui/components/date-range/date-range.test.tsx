import { useState } from 'react';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { DateRange } from './date-range';

import type { IDateRange } from './date-range';

const Harness = ({ onChange }: { onChange: (value: IDateRange) => void }) => {
  const [value, setValue] = useState<IDateRange>({ from: null, to: null });
  return (
    <DateRange
      fromLabel="Từ ngày"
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
});
