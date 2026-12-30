import { useState } from 'react';

import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { MultiSelect } from './multi-select';
import { SelectOption } from './select';

import type { ComponentProps } from 'react';

type TMultiSelectProps = ComponentProps<typeof MultiSelect>;

interface IHarnessProps extends Omit<TMultiSelectProps, 'value' | 'onValueChange' | 'children'> {
  initial?: string[];
  onChange?: TMultiSelectProps['onValueChange'];
  onSubmit?: () => void;
}

const Harness = ({ initial = [], onChange, onSubmit, ...props }: IHarnessProps) => {
  const [value, setValue] = useState(initial);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit?.();
      }}
    >
      <label htmlFor="groups">Nhóm</label>
      <MultiSelect
        id="groups"
        placeholder="Chọn nhóm"
        value={value}
        onValueChange={(next) => {
          setValue(next);
          onChange?.(next);
        }}
        {...props}
      >
        <SelectOption value="vt">VT Vật tư</SelectOption>
        <SelectOption value="dv">DV Dịch vụ</SelectOption>
        <SelectOption disabled value="cu">
          CU Nhóm cũ
        </SelectOption>
        <SelectOption value="xd">XD Xây dựng</SelectOption>
      </MultiSelect>
      <button type="submit">Lưu</button>
    </form>
  );
};

const getField = () => screen.getByRole('combobox', { name: 'Nhóm' });
const getActiveOption = () =>
  document.getElementById(getField().getAttribute('aria-activedescendant') ?? '');
const getChosenOptions = () =>
  screen.queryAllByRole('option', { selected: true }).map((option) => option.textContent);

describe('MultiSelect', () => {
  it('shows its placeholder while nothing is chosen', () => {
    render(<Harness />);
    expect(getField()).toHaveTextContent('Chọn nhóm');
  });

  it('names every option chosen, in the order of the list', () => {
    render(<Harness initial={['xd', 'vt']} />);
    expect(getField()).toHaveTextContent('VT Vật tư, XD Xây dựng');
  });

  it('says the summary it is given in place of the names, once something is chosen', async () => {
    render(<Harness summary="VT – XD" />);
    const before = getField().textContent;
    await userEvent.click(getField());
    await userEvent.click(screen.getByRole('option', { name: 'XD Xây dựng' }));
    expect([before, getField().textContent]).toEqual(['Chọn nhóm', 'VT – XD']);
  });

  it('says that several options can be chosen, and which are', async () => {
    render(<Harness initial={['vt', 'xd']} />);
    await userEvent.click(getField());
    expect(screen.getByRole('listbox', { name: 'Nhóm' })).toHaveAttribute(
      'aria-multiselectable',
      'true',
    );
    expect(getChosenOptions()).toEqual(['VT Vật tư', 'XD Xây dựng']);
  });

  it('adds one option after the other without closing, the focus on the field', async () => {
    const handleChange = vi.fn<(value: string[]) => void>();
    render(<Harness onChange={handleChange} />);
    await userEvent.click(getField());
    await userEvent.click(screen.getByRole('option', { name: 'XD Xây dựng' }));
    await userEvent.click(screen.getByRole('option', { name: 'VT Vật tư' }));
    expect(handleChange.mock.calls).toEqual([[['xd']], [['vt', 'xd']]]);
    expect(getChosenOptions()).toEqual(['VT Vật tư', 'XD Xây dựng']);
    expect(getField()).toHaveFocus();
  });

  it('takes out the option pressed again', async () => {
    const handleChange = vi.fn<(value: string[]) => void>();
    render(<Harness initial={['vt', 'xd']} onChange={handleChange} />);
    await userEvent.click(getField());
    await userEvent.click(screen.getByRole('option', { name: 'VT Vật tư' }));
    expect(handleChange.mock.calls).toEqual([[['xd']]]);
  });

  it('leaves a disabled option as it is', async () => {
    const handleChange = vi.fn<(value: string[]) => void>();
    render(<Harness initial={['cu']} onChange={handleChange} />);
    await userEvent.click(getField());
    await userEvent.click(screen.getByRole('option', { name: 'CU Nhóm cũ' }));
    expect(handleChange).not.toHaveBeenCalled();
  });

  it('chooses with Enter and Space, never submitting the form around it', async () => {
    const handleSubmit = vi.fn<() => void>();
    render(<Harness onSubmit={handleSubmit} />);
    getField().focus();
    await userEvent.keyboard('{ArrowDown}{Enter}{ArrowDown} ');
    expect(getChosenOptions()).toEqual(['VT Vật tư', 'DV Dịch vụ']);
    expect(handleSubmit).not.toHaveBeenCalled();
  });

  it('opens at the first option chosen', async () => {
    render(<Harness initial={['xd']} />);
    getField().focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(getActiveOption()).toHaveTextContent('XD Xây dựng');
  });

  it('skips a disabled option with the arrows, and goes to an option by its first letter', async () => {
    render(<Harness />);
    getField().focus();
    await userEvent.keyboard('{Enter}{ArrowDown}{ArrowDown}');
    const afterArrows = getActiveOption()?.textContent;
    await userEvent.keyboard('d');
    expect([afterArrows, getActiveOption()?.textContent]).toEqual(['XD Xây dựng', 'DV Dịch vụ']);
  });

  it.each([
    ['Escape', '{Escape}'],
    ['Alt+Arrow Up', '{Alt>}{ArrowUp}{/Alt}'],
  ])('closes on %s, keeping what was chosen and the focus', async (_, keys) => {
    const handleChange = vi.fn<(value: string[]) => void>();
    render(<Harness initial={['vt']} onChange={handleChange} />);
    getField().focus();
    await userEvent.keyboard(`{ArrowDown}{ArrowDown}${keys}`);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(getField()).toHaveFocus();
    expect(handleChange).not.toHaveBeenCalled();
  });

  it('closes on Tab and goes on to the next field', async () => {
    render(<Harness />);
    getField().focus();
    await userEvent.keyboard('{ArrowDown}{Tab}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lưu' })).toHaveFocus();
  });

  it('closes on a press outside and on a second press on the field', async () => {
    render(<Harness />);
    await userEvent.click(getField());
    await userEvent.click(document.body);
    const afterOutside = screen.queryByRole('listbox');
    await userEvent.dblClick(getField());
    expect([afterOutside, screen.queryByRole('listbox')]).toEqual([null, null]);
  });

  it('cannot be opened when disabled', () => {
    render(<Harness disabled />);
    fireEvent.mouseDown(getField());
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('hands its caller the field, which is marked invalid and described like an Input', () => {
    const fields: (HTMLButtonElement | null)[] = [];
    render(
      <Harness
        ref={(field) => {
          fields.push(field);
        }}
        aria-invalid
        aria-describedby="groups-hint"
      />,
    );
    expect(fields).toEqual([getField()]);
    expect(getField()).toHaveAttribute('aria-invalid', 'true');
    expect(getField()).toHaveAttribute('aria-describedby', 'groups-hint');
  });

  it('drops a value no option has with the next choice', async () => {
    const handleChange = vi.fn<(value: string[]) => void>();
    render(<Harness initial={['gone', 'vt']} onChange={handleChange} />);
    expect(getField()).toHaveTextContent(/^VT Vật tư$/);
    await userEvent.click(getField());
    await userEvent.click(screen.getByRole('option', { name: 'DV Dịch vụ' }));
    expect(handleChange).toHaveBeenCalledExactlyOnceWith(['vt', 'dv']);
  });
});
