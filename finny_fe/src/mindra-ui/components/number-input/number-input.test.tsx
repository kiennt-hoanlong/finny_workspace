import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { NumberInput } from './number-input';

const getAmount = () => screen.getByRole('textbox', { name: 'Số tiền' });

describe('NumberInput', () => {
  it('formats the amount in vi-VN when the field loses focus', async () => {
    const onValueChange = vi.fn();
    render(<NumberInput aria-label="Số tiền" onValueChange={onValueChange} />);
    await userEvent.type(getAmount(), '1250000');
    await userEvent.tab();
    expect([getAmount(), onValueChange.mock.lastCall]).toEqual([
      expect.objectContaining({ value: '1.250.000' }),
      [1250000],
    ]);
  });

  it('ignores letters and, by default, the minus sign', async () => {
    render(<NumberInput aria-label="Số tiền" />);
    await userEvent.type(getAmount(), '-12ab3');
    expect(getAmount()).toHaveValue('123');
  });

  it('accepts negative amounts and decimals when allowed', async () => {
    const onValueChange = vi.fn();
    render(
      <NumberInput
        allowNegative
        aria-label="Số tiền"
        fractionDigits={2}
        onValueChange={onValueChange}
      />,
    );
    await userEvent.type(getAmount(), '-1250,5');
    await userEvent.tab();
    expect([getAmount(), onValueChange.mock.lastCall]).toEqual([
      expect.objectContaining({ value: '-1.250,50' }),
      [-1250.5],
    ]);
  });

  it('shows only the decimals typed once fewer may show', async () => {
    render(<NumberInput aria-label="Số tiền" fractionDigits={2} minFractionDigits={0} />);
    await userEvent.type(getAmount(), '1250');
    await userEvent.tab();
    expect(getAmount()).toHaveValue('1.250');
    await userEvent.type(getAmount(), ',5');
    await userEvent.tab();
    expect(getAmount()).toHaveValue('1.250,5');
  });

  it('reports an empty field as null', async () => {
    const onValueChange = vi.fn();
    render(<NumberInput aria-label="Số tiền" defaultValue={5} onValueChange={onValueChange} />);
    await userEvent.clear(getAmount());
    expect(onValueChange).toHaveBeenLastCalledWith(null);
  });

  it('shows the controlled value formatted', () => {
    render(<NumberInput aria-label="Số tiền" value={850000} />);
    expect(getAmount()).toHaveValue('850.000');
  });

  it('shows the digits typed, also of a number JavaScript rounds', async () => {
    const onValueChange = vi.fn();
    render(<NumberInput aria-label="Số tiền" onValueChange={onValueChange} />);
    await userEvent.type(getAmount(), '9999999999999999');
    await userEvent.tab();
    expect(getAmount()).toHaveValue('9.999.999.999.999.999');
    expect(onValueChange).toHaveBeenLastCalledWith(10_000_000_000_000_000);
  });

  it('keeps a paste no number holds, as the largest there is, and never as none', async () => {
    const onValueChange = vi.fn();
    render(<NumberInput aria-label="Số tiền" defaultValue={5} onValueChange={onValueChange} />);
    await userEvent.clear(getAmount());
    await userEvent.paste('9'.repeat(400));
    await userEvent.tab();
    expect(getAmount()).toHaveValue(`9${'.999'.repeat(133)}`);
    expect(onValueChange).toHaveBeenLastCalledWith(1e300);
  });

  it('takes a number copied with decimals for what it is, not for a hundred times as much', async () => {
    const onValueChange = vi.fn();
    render(<NumberInput aria-label="Số tiền" onValueChange={onValueChange} />);
    await userEvent.click(getAmount());
    await userEvent.paste('30,000,000.00');
    await userEvent.tab();
    expect(getAmount()).toHaveValue('30.000.000');
    expect(onValueChange.mock.calls).toEqual([[30_000_000]]);
  });

  it('shows the value it is given once that is no longer the one typed', async () => {
    const { rerender } = render(<NumberInput aria-label="Số tiền" value={5} />);
    await userEvent.type(getAmount(), '0');
    rerender(<NumberInput aria-label="Số tiền" value={7} />);
    await userEvent.tab();
    expect(getAmount()).toHaveValue('7');
  });
});
