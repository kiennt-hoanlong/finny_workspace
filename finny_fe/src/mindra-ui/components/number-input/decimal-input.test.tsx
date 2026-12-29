import { useState } from 'react';

import { createEvent, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { DecimalInput } from './decimal-input';

import type { ComponentProps } from 'react';

const getAmount = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Số nguyên tệ' });

type TBoxProps = Pick<
  ComponentProps<typeof DecimalInput>,
  'fractionDigits' | 'maxDigits' | 'value' | 'onValueChange'
>;

const Box = ({ value: first, onValueChange, ...options }: TBoxProps) => {
  const [value, setValue] = useState(first);
  return (
    <DecimalInput
      aria-label="Số nguyên tệ"
      value={value}
      onValueChange={(next) => {
        setValue(next);
        onValueChange?.(next);
      }}
      {...options}
    />
  );
};

/** What the browser reports once `text` is in the field, however it came there. */
const putIn = (text: string, init: InputEventInit) =>
  fireEvent(getAmount(), createEvent.input(getAmount(), { target: { value: text }, ...init }));

describe('DecimalInput', () => {
  it('keeps every digit of a number too long for JavaScript', async () => {
    const onValueChange = vi.fn();
    render(<Box fractionDigits={2} onValueChange={onValueChange} value={null} />);
    await userEvent.type(getAmount(), '999999999999999,99');
    await userEvent.tab();
    expect(getAmount()).toHaveValue('999.999.999.999.999,99');
    expect(onValueChange).toHaveBeenLastCalledWith('999999999999999.99');
  });

  it('is null when emptied', async () => {
    const onValueChange = vi.fn();
    render(<Box onValueChange={onValueChange} value="1000" />);
    await userEvent.clear(getAmount());
    expect(onValueChange).toHaveBeenLastCalledWith(null);
  });

  describe('with `maxDigits`', () => {
    it('does not take one digit more, nor hears of it', async () => {
      const onValueChange = vi.fn();
      render(<Box maxDigits={3} onValueChange={onValueChange} value={null} />);
      await userEvent.type(getAmount(), '1234');
      expect(getAmount()).toHaveValue('123');
      expect(onValueChange.mock.calls).toEqual([['1'], ['12'], ['123']]);
    });

    it('leaves the caret where the digit was typed, and refuses the same digit again', async () => {
      render(<Box maxDigits={3} value="123" />);
      await userEvent.type(getAmount(), '99', { initialSelectionStart: 1 });
      expect(getAmount()).toHaveValue('123');
      expect(getAmount().selectionStart).toBe(1);
      await userEvent.keyboard('{Backspace}7');
      expect(getAmount()).toHaveValue('723');
    });

    it('counts neither the decimals nor the zeros in front', async () => {
      render(<Box fractionDigits={2} maxDigits={3} value={null} />);
      await userEvent.type(getAmount(), '00123,45');
      expect(getAmount()).toHaveValue('00123,45');
      await userEvent.tab();
      expect(getAmount()).toHaveValue('123,45');
    });

    it('takes a digit over a selection', async () => {
      render(<Box maxDigits={3} value="123" />);
      await userEvent.type(getAmount(), '9', { initialSelectionStart: 0, initialSelectionEnd: 3 });
      expect(getAmount()).toHaveValue('9');
    });

    it('does not take one digit more from an input method, which sends all it has composed', () => {
      render(<Box maxDigits={3} value="123" />);
      putIn('1234', { inputType: 'insertCompositionText', data: '1234' });
      expect(getAmount()).toHaveValue('123');
    });

    it('keeps a longer number put in whole, not key by key, for the form to refuse', () => {
      const onValueChange = vi.fn();
      render(<Box maxDigits={3} onValueChange={onValueChange} value="123" />);
      putIn('45678', { inputType: 'insertText', data: '45678' });
      expect(getAmount()).toHaveValue('45678');
      expect(onValueChange).toHaveBeenLastCalledWith('45678');
    });

    it('keeps a longer paste for the form to refuse, and only lets it shrink', async () => {
      const onValueChange = vi.fn();
      render(<Box maxDigits={3} onValueChange={onValueChange} value={null} />);
      await userEvent.click(getAmount());
      await userEvent.paste('12345');
      expect(getAmount()).toHaveValue('12345');
      expect(onValueChange).toHaveBeenLastCalledWith('12345');
      await userEvent.keyboard('6');
      expect(getAmount()).toHaveValue('12345');
      await userEvent.keyboard('{Backspace}');
      expect(getAmount()).toHaveValue('1234');
    });

    it('takes a digit typed over part of a longer number, which leaves it shorter', async () => {
      render(<Box maxDigits={3} value="123456" />);
      await userEvent.type(getAmount(), '9', { initialSelectionStart: 0, initialSelectionEnd: 2 });
      expect(getAmount()).toHaveValue('93.456');
    });
  });
});
