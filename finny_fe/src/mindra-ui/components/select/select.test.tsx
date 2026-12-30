import { useState } from 'react';

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { Select, SelectOption } from './select';

import type { ComponentProps } from 'react';

type TSelectProps = Partial<ComponentProps<typeof Select>>;

const renderSelect = (props: TSelectProps = {}) =>
  render(
    <form aria-label="Phiếu">
      <label htmlFor="status">Trạng thái</label>
      <Select defaultValue="draft" id="status" name="status" {...props}>
        <SelectOption value="draft">Chưa ghi sổ</SelectOption>
        <SelectOption disabled value="locked">
          Đã khoá
        </SelectOption>
        <SelectOption value="posted">Đã ghi sổ</SelectOption>
        <SelectOption value="cancelled">Đã huỷ</SelectOption>
      </Select>
      <button type="button">Sau</button>
    </form>,
  );

const getTrigger = () => screen.getByRole('combobox', { name: 'Trạng thái' });
const getActiveOption = () =>
  document.getElementById(getTrigger().getAttribute('aria-activedescendant') ?? '');
const getNativeSelect = () => {
  const select = document.querySelector('select');
  if (!select) throw new Error('No native select');
  return select;
};
const getFormValue = () =>
  new FormData(screen.getByRole<HTMLFormElement>('form', { name: 'Phiếu' })).get('status');

describe('Select', () => {
  describe('closed', () => {
    it('shows the selected label in a combobox named by its label', () => {
      renderSelect();
      expect(getTrigger()).toHaveTextContent('Chưa ghi sổ');
    });

    it('is collapsed with no list', () => {
      renderSelect();
      expect(getTrigger()).toHaveAttribute('aria-expanded', 'false');
    });

    it('marks the field invalid like an Input', () => {
      renderSelect({ 'aria-invalid': true });
      expect(getTrigger()).toHaveAttribute('aria-invalid', 'true');
    });

    it('cannot be opened when disabled', async () => {
      renderSelect({ disabled: true });
      await userEvent.click(getTrigger());
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    });

    it('draws the chevron as decoration only', () => {
      renderSelect();
      expect(getTrigger().querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    });
  });

  describe('with the pointer', () => {
    it('opens its own list of options instead of the browser one', async () => {
      renderSelect();
      await userEvent.click(getTrigger());
      expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
        'Chưa ghi sổ',
        'Đã khoá',
        'Đã ghi sổ',
        'Đã huỷ',
      ]);
    });

    it('marks the selected option', async () => {
      renderSelect();
      await userEvent.click(getTrigger());
      expect(screen.getByRole('option', { name: 'Chưa ghi sổ' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
    });

    it('selects the option clicked and closes the list', async () => {
      renderSelect();
      await userEvent.click(getTrigger());
      await userEvent.click(screen.getByRole('option', { name: 'Đã ghi sổ' }));
      expect([getTrigger().textContent, screen.queryByRole('listbox')]).toEqual([
        'Đã ghi sổ',
        null,
      ]);
    });

    it('keeps the focus on the field after a choice', async () => {
      renderSelect();
      await userEvent.click(getTrigger());
      await userEvent.click(screen.getByRole('option', { name: 'Đã ghi sổ' }));
      expect(getTrigger()).toHaveFocus();
    });

    it('reports the new value through onChange', async () => {
      const handleChange = vi.fn<(value: string) => void>();
      renderSelect({ onChange: (event) => handleChange(event.target.value) });
      await userEvent.click(getTrigger());
      await userEvent.click(screen.getByRole('option', { name: 'Đã ghi sổ' }));
      expect(handleChange).toHaveBeenCalledWith('posted');
    });

    it('ignores a disabled option and stays open', async () => {
      renderSelect();
      await userEvent.click(getTrigger());
      await userEvent.click(screen.getByRole('option', { name: 'Đã khoá' }));
      expect([getTrigger().textContent, screen.queryByRole('listbox')]).toEqual([
        'Chưa ghi sổ',
        screen.getByRole('listbox'),
      ]);
    });

    it('closes without a change on a press outside', async () => {
      renderSelect();
      await userEvent.click(getTrigger());
      await userEvent.click(document.body);
      expect([getTrigger().textContent, screen.queryByRole('listbox')]).toEqual([
        'Chưa ghi sổ',
        null,
      ]);
    });

    it('focuses the field without opening it when its label is clicked', async () => {
      renderSelect();
      await userEvent.click(screen.getByText('Trạng thái'));
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    });
  });

  describe('with the keyboard', () => {
    const focusTrigger = () => getTrigger().focus();

    it.each(['{ArrowDown}', '{ArrowUp}', '{Enter}', ' ', '{Alt>}{ArrowDown}{/Alt}'])(
      'opens on %s with the selected option active',
      async (keys) => {
        renderSelect({ defaultValue: 'posted' });
        focusTrigger();
        await userEvent.keyboard(keys);
        expect(getActiveOption()).toHaveTextContent('Đã ghi sổ');
      },
    );

    it('keeps the focus on the field while the list is open', async () => {
      renderSelect();
      focusTrigger();
      await userEvent.keyboard('{ArrowDown}');
      expect(getTrigger()).toHaveFocus();
    });

    it('moves past disabled options with the arrows', async () => {
      renderSelect();
      focusTrigger();
      await userEvent.keyboard('{ArrowDown}{ArrowDown}');
      expect(getActiveOption()).toHaveTextContent('Đã ghi sổ');
    });

    it('goes to the last and first options with End and Home', async () => {
      renderSelect();
      focusTrigger();
      await userEvent.keyboard('{ArrowDown}{End}');
      const last = getActiveOption()?.textContent;
      await userEvent.keyboard('{Home}');
      expect([last, getActiveOption()?.textContent]).toEqual(['Đã huỷ', 'Chưa ghi sổ']);
    });

    it('jumps to the option starting with a typed letter, accents ignored', async () => {
      renderSelect();
      focusTrigger();
      await userEvent.keyboard('{ArrowDown}d');
      expect(getActiveOption()).toHaveTextContent('Đã ghi sổ');
    });

    it('opens at the option starting with a letter typed while closed', async () => {
      renderSelect();
      focusTrigger();
      await userEvent.keyboard('d');
      expect(getActiveOption()).toHaveTextContent('Đã ghi sổ');
    });

    it.each(['{Enter}', ' '])('selects the active option with %s and closes', async (key) => {
      renderSelect();
      focusTrigger();
      await userEvent.keyboard(`{ArrowDown}{End}${key}`);
      expect([getTrigger().textContent, screen.queryByRole('listbox')]).toEqual(['Đã huỷ', null]);
    });

    it('closes without a change on Escape and keeps the focus', async () => {
      renderSelect();
      focusTrigger();
      await userEvent.keyboard('{ArrowDown}{End}{Escape}');
      expect([getTrigger().textContent, document.activeElement]).toEqual([
        'Chưa ghi sổ',
        getTrigger(),
      ]);
    });

    it('closes without a change on Tab and moves the focus on', async () => {
      renderSelect();
      focusTrigger();
      await userEvent.keyboard('{ArrowDown}{End}');
      await userEvent.tab();
      expect([getTrigger().textContent, screen.queryByRole('listbox')]).toEqual([
        'Chưa ghi sổ',
        null,
      ]);
    });

    it('names the list after the field label', async () => {
      renderSelect();
      focusTrigger();
      await userEvent.keyboard('{ArrowDown}');
      expect(screen.getByRole('listbox', { name: 'Trạng thái' })).toBeInTheDocument();
    });

    it('selects the active option with Alt+Arrow Up and closes', async () => {
      renderSelect();
      focusTrigger();
      await userEvent.keyboard('{ArrowDown}{End}{Alt>}{ArrowUp}{/Alt}');
      expect([getTrigger().textContent, screen.queryByRole('listbox')]).toEqual(['Đã huỷ', null]);
    });

    it('points the field at the active option for screen readers', async () => {
      renderSelect();
      focusTrigger();
      await userEvent.keyboard('{ArrowDown}');
      expect(screen.getByRole('listbox')).toContainElement(getActiveOption());
    });
  });

  describe('in a form', () => {
    it('submits the selected value under its name', async () => {
      renderSelect();
      await userEvent.click(getTrigger());
      await userEvent.click(screen.getByRole('option', { name: 'Đã huỷ' }));
      expect(getFormValue()).toBe('cancelled');
    });

    it('shows a value set on the form element by code, as react-hook-form does', () => {
      renderSelect();
      fireEvent.change(getNativeSelect(), { target: { value: 'posted' } });
      expect(getTrigger()).toHaveTextContent('Đã ghi sổ');
    });

    it('shows a value assigned to the form element without an event', () => {
      renderSelect();
      act(() => {
        getNativeSelect().value = 'posted';
      });
      expect(getTrigger()).toHaveTextContent('Đã ghi sổ');
    });

    it('goes back to its default value when the form is reset', async () => {
      renderSelect();
      await userEvent.click(getTrigger());
      await userEvent.click(screen.getByRole('option', { name: 'Đã huỷ' }));
      screen.getByRole<HTMLFormElement>('form', { name: 'Phiếu' }).reset();
      await waitFor(() => expect(getTrigger()).toHaveTextContent('Chưa ghi sổ'));
    });

    it('hands its ref to the form element so form libraries can read the value', () => {
      const ref = { current: null as HTMLSelectElement | null };
      renderSelect({ ref });
      expect(ref.current?.value).toBe('draft');
    });

    it('moves the focus to the field when code focuses the form element, as react-hook-form does', () => {
      const handleBlur = vi.fn<() => void>();
      renderSelect({ onBlur: handleBlur });
      act(() => getNativeSelect().focus());
      expect(getTrigger()).toHaveFocus();
      expect(handleBlur).not.toHaveBeenCalled();
    });

    it('reports leaving the field through onBlur', async () => {
      const handleBlur = vi.fn<(name: string) => void>();
      renderSelect({ onBlur: (event) => handleBlur(event.target.name) });
      getTrigger().focus();
      await userEvent.tab();
      expect(handleBlur).toHaveBeenCalledWith('status');
    });
  });

  describe('when the options change', () => {
    const ABC = [
      { value: 'a', label: 'A' },
      { value: 'b', label: 'B' },
      { value: 'c', label: 'C' },
    ];
    const renderOptions = (options: typeof ABC, props: TSelectProps = {}) => (
      <Select aria-label="Trạng thái" name="status" {...props}>
        {options.map((option) => (
          <SelectOption key={option.value} value={option.value}>
            {option.label}
          </SelectOption>
        ))}
      </Select>
    );
    const getShownAndSent = () => [getTrigger().textContent, getNativeSelect().value];

    it('shows the option the form sends once options load after the first render', () => {
      const { rerender } = render(renderOptions([]));
      rerender(renderOptions(ABC));
      expect(getShownAndSent()).toEqual(['A', 'a']);
    });

    it('shows the option the form sends when the selected option is removed', () => {
      const { rerender } = render(renderOptions(ABC, { defaultValue: 'b' }));
      rerender(
        renderOptions(
          ABC.filter((option) => option.value !== 'b'),
          { defaultValue: 'b' },
        ),
      );
      expect(getShownAndSent()).toEqual(['A', 'a']);
    });

    it('shows nothing, like a native select, when code sets a value no option has', () => {
      render(renderOptions(ABC));
      act(() => {
        getNativeSelect().value = 'z';
      });
      expect([getTrigger().textContent, getNativeSelect().selectedIndex]).toEqual(['', -1]);
    });

    it('shows nothing when a form library starts it with a value no option has', () => {
      // react-hook-form `register` assigns `select.value` when it gets the ref.
      const setEmptyValue = (select: HTMLSelectElement | null) => {
        if (select) Reflect.set(select, 'value', '');
      };
      render(renderOptions(ABC, { ref: setEmptyValue }));
      expect([getTrigger().textContent, getNativeSelect().selectedIndex]).toEqual(['', -1]);
    });

    it('picks the first option once options load into a field showing nothing', () => {
      const { rerender } = render(renderOptions(ABC));
      act(() => {
        getNativeSelect().value = 'z';
      });
      rerender(renderOptions([...ABC, { value: 'd', label: 'D' }]));
      expect(getShownAndSent()).toEqual(['A', 'a']);
    });

    it('shows the option the form sends when the given value matches none', () => {
      render(renderOptions(ABC, { value: 'z', onChange: () => undefined }));
      expect(getShownAndSent()).toEqual(['A', 'a']);
    });
  });

  describe('open from the start', () => {
    it('shows its list on the first option that can be chosen when none is', () => {
      render(
        <Select shouldOpenOnMount aria-label="Trạng thái" defaultValue="">
          <SelectOption disabled value="locked">
            Đã khoá
          </SelectOption>
          <SelectOption value="posted">Đã ghi sổ</SelectOption>
        </Select>,
      );
      expect(getActiveOption()).toHaveTextContent('Đã ghi sổ');
    });
  });

  describe('controlled', () => {
    const ControlledSelect = () => {
      const [value, setValue] = useState('draft');
      return (
        <>
          <Select
            aria-label="Trạng thái"
            onChange={(event) => setValue(event.target.value)}
            value={value}
          >
            <SelectOption value="draft">Chưa ghi sổ</SelectOption>
            <SelectOption value="posted">Đã ghi sổ</SelectOption>
          </Select>
          <output>{value}</output>
        </>
      );
    };

    it('follows the value it is given', async () => {
      render(<ControlledSelect />);
      await userEvent.click(getTrigger());
      await userEvent.click(screen.getByRole('option', { name: 'Đã ghi sổ' }));
      expect([getTrigger().textContent, screen.getByRole('status').textContent]).toEqual([
        'Đã ghi sổ',
        'posted',
      ]);
    });
  });
});
