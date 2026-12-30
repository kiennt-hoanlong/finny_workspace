import { useState } from 'react';

import { createEvent, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { DecimalInput } from './decimal-input';

import type { ClipboardEvent, ComponentProps } from 'react';

const getAmount = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Số nguyên tệ' });

type TBoxProps = Pick<
  ComponentProps<typeof DecimalInput>,
  | 'allowNegative'
  | 'fractionDigits'
  | 'maxDigits'
  | 'maxLength'
  | 'onPaste'
  | 'onValueChange'
  | 'readOnly'
  | 'value'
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

  describe('with a number copied from elsewhere', () => {
    const paste = async (text: string) => {
      await userEvent.click(getAmount());
      await userEvent.paste(text);
    };

    it.each(['30.000.000,00', '30000000.00', '30,000,000.00'])(
      'takes %s for 30 million dong, and shows so at once',
      async (text) => {
        const onValueChange = vi.fn();
        render(<Box onValueChange={onValueChange} value={null} />);
        await paste(text);
        expect(getAmount()).toHaveValue('30.000.000');
        await userEvent.tab();
        expect(getAmount()).toHaveValue('30.000.000');
        expect(onValueChange.mock.calls).toEqual([['30000000']]);
      },
    );

    it.each(['1234.56', '1,234.56', '1.234,56'])(
      'takes %s for 1234.56 where there are two decimals',
      async (text) => {
        const onValueChange = vi.fn();
        render(<Box fractionDigits={2} onValueChange={onValueChange} value={null} />);
        await paste(text);
        expect(getAmount()).toHaveValue('1.234,56');
        await userEvent.tab();
        expect(getAmount()).toHaveValue('1.234,56');
        expect(onValueChange.mock.calls).toEqual([['1234.56']]);
      },
    );

    it('puts it in place of what is selected, and goes on from there', async () => {
      const onValueChange = vi.fn();
      render(<Box fractionDigits={2} onValueChange={onValueChange} value="30000" />);
      await userEvent.click(getAmount());
      getAmount().select();
      await userEvent.paste('30,000.5');
      expect(getAmount()).toHaveValue('30.000,5');
      await userEvent.keyboard('5');
      expect(getAmount()).toHaveValue('30.000,55');
      expect(onValueChange).toHaveBeenLastCalledWith('30000.55');
    });

    it('puts it where the caret is, beside the digits that stay', async () => {
      const onValueChange = vi.fn();
      render(<Box onValueChange={onValueChange} value="1250" />);
      await paste('5,00');
      expect(getAmount()).toHaveValue('1.2505');
      expect(onValueChange).toHaveBeenLastCalledWith('12505');
    });

    it.each([
      ['5,00', 0, '30000', 2, '305.000', 3, '3051000'],
      ['7.5', 2, '1234.56', 5, '1.2347,55', 8, '12347.51'],
    ] as const)(
      'leaves the caret behind %s, where a paste leaves it, not at the end',
      async (text, fractionDigits, value, at, shown, caret, typedOn) => {
        const onValueChange = vi.fn();
        render(<Box fractionDigits={fractionDigits} onValueChange={onValueChange} value={value} />);
        await userEvent.click(getAmount());
        getAmount().setSelectionRange(at, at);
        await userEvent.paste(text);
        expect(getAmount()).toHaveValue(shown);
        expect(getAmount().selectionStart).toBe(caret);

        await userEvent.keyboard('1');
        expect(onValueChange).toHaveBeenLastCalledWith(typedOn);
      },
    );

    it('keeps its sign where a negative amount is allowed', async () => {
      const onValueChange = vi.fn();
      render(<Box allowNegative onValueChange={onValueChange} value={null} />);
      await paste('(5,000,000.00)');
      expect(getAmount()).toHaveValue('-5.000.000');
      expect(onValueChange).toHaveBeenLastCalledWith('-5000000');
    });

    it('keeps one longer than `maxDigits` for the form to refuse, as any other paste', async () => {
      const onValueChange = vi.fn();
      render(<Box maxDigits={3} onValueChange={onValueChange} value={null} />);
      await paste('12,345.00');
      expect(getAmount()).toHaveValue('12.345');
      expect(onValueChange).toHaveBeenLastCalledWith('12345');
    });

    it('leaves the text as it is pasted when it reads the same typed', async () => {
      const onValueChange = vi.fn();
      render(<Box fractionDigits={2} onValueChange={onValueChange} value={null} />);
      await paste('1234,56');
      expect(getAmount()).toHaveValue('1234,56');
      expect(onValueChange).toHaveBeenLastCalledWith('1234.56');
    });

    it('still takes what is edited as it is typed: 30.000 less a digit is 3.000', async () => {
      const onValueChange = vi.fn();
      render(<Box fractionDigits={2} onValueChange={onValueChange} value={null} />);
      await paste('30.000');
      await userEvent.keyboard('{Backspace}');
      expect(getAmount()).toHaveValue('30.00');
      expect(onValueChange).toHaveBeenLastCalledWith('3000');
    });

    it('tells the caller of the paste, who may have dealt with it', async () => {
      const onValueChange = vi.fn();
      const handlePaste = vi.fn((event: ClipboardEvent<HTMLInputElement>) => {
        event.preventDefault();
      });
      render(<Box onPaste={handlePaste} onValueChange={onValueChange} value={null} />);
      await paste('30.000.000,00');
      expect(handlePaste).toHaveBeenCalledTimes(1);
      expect(onValueChange).not.toHaveBeenCalled();
      expect(getAmount()).toHaveValue('');
    });

    it('does not put it in a field that is only read', async () => {
      const onValueChange = vi.fn();
      render(<Box readOnly onValueChange={onValueChange} value="5" />);
      await paste('30.000.000,00');
      expect(getAmount()).toHaveValue('5');
      expect(onValueChange).not.toHaveBeenCalled();
    });

    it('fits it in the length a field has, once written without its decimals', async () => {
      const onValueChange = vi.fn();
      render(<Box maxLength={4} onValueChange={onValueChange} value={null} />);
      await paste('12,00');
      expect(getAmount()).toHaveValue('12');
      expect(onValueChange).toHaveBeenLastCalledWith('12');
    });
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
