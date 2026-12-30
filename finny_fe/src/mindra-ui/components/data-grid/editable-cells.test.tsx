import { useState } from 'react';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { Select, SelectOption } from '../select';
import {
  GridCustomEditCell,
  GridDecimalEditCell,
  GridLookupEditCell,
  GridNumberEditCell,
  GridTextEditCell,
} from './editable-cells';

import type { ReactNode } from 'react';

const InTable = ({ children }: { children: ReactNode }) => (
  <table>
    <tbody>
      <tr>{children}</tr>
    </tbody>
  </table>
);

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

describe('editable grid cells', () => {
  it('edits on click, saves on Enter and keeps the focus on the cell', async () => {
    const onCommit = vi.fn();
    render(
      <InTable>
        <GridTextEditCell label="Diễn giải" onCommit={onCommit} value="Giấy in A4" />
      </InTable>,
    );
    await userEvent.click(screen.getByRole('button', { name: /Diễn giải/ }));
    await userEvent.clear(screen.getByRole('textbox', { name: 'Diễn giải' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Diễn giải' }), 'Bút bi{Enter}');
    expect([onCommit.mock.calls, document.activeElement?.tagName]).toEqual([
      [['Bút bi']],
      'BUTTON',
    ]);
  });

  it('cancels on Escape without saving', async () => {
    const onCommit = vi.fn();
    render(
      <InTable>
        <GridTextEditCell label="Diễn giải" onCommit={onCommit} value="Giấy in A4" />
      </InTable>,
    );
    await userEvent.click(screen.getByRole('button', { name: /Diễn giải/ }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Diễn giải' }), ' đỏ{Escape}');
    expect([
      onCommit.mock.calls,
      screen.getByRole('button', { name: /Diễn giải/ }).textContent,
    ]).toEqual([[], 'Giấy in A4']);
  });

  it('opens with F2 from the keyboard and saves when the focus leaves', async () => {
    const onCommit = vi.fn();
    render(
      <InTable>
        <GridNumberEditCell label="Số tiền" onCommit={onCommit} value={850000} />
      </InTable>,
    );
    screen.getByRole('button', { name: /Số tiền/ }).focus();
    await userEvent.keyboard('{F2}');
    await userEvent.clear(screen.getByRole('textbox', { name: 'Số tiền' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Số tiền' }), '900000');
    await userEvent.tab();
    expect(onCommit).toHaveBeenCalledWith(900000);
  });

  it('saves nothing when left as it was opened, though its value changed meanwhile', async () => {
    const onCommit = vi.fn();
    const renderValue = (value: number | null) => (
      <InTable>
        <GridNumberEditCell label="Số tiền" onCommit={onCommit} value={value} />
      </InTable>
    );
    const { rerender } = render(renderValue(null));
    await userEvent.click(screen.getByRole('button', { name: /Số tiền/ }));
    rerender(renderValue(2_515_025));
    await userEvent.tab();
    expect([
      onCommit.mock.calls,
      screen.getByRole('button', { name: /Số tiền/ }).textContent,
    ]).toEqual([[], '2.515.025']);
  });

  it('selects the current text when editing starts, so typing replaces it', async () => {
    render(
      <InTable>
        <GridTextEditCell label="Diễn giải" onCommit={vi.fn()} value="Giấy in A4" />
      </InTable>,
    );
    await userEvent.click(screen.getByRole('button', { name: /Diễn giải/ }));
    const editor = screen.getByRole<HTMLInputElement>('textbox', { name: 'Diễn giải' });
    expect([editor.selectionStart, editor.selectionEnd]).toEqual([0, 'Giấy in A4'.length]);
  });

  it('shows numbers formatted vi-VN when not editing', () => {
    render(
      <InTable>
        <GridNumberEditCell label="Số tiền" onCommit={vi.fn()} value={1200000} />
      </InTable>,
    );
    expect(screen.getByRole('button', { name: /Số tiền/ })).toHaveTextContent('1.200.000');
  });

  it('keeps every digit of a decimal string, and takes no more than `maxDigits`', async () => {
    const onCommit = vi.fn();
    render(
      <InTable>
        <GridDecimalEditCell
          fractionDigits={2}
          label="Số nguyên tệ"
          maxDigits={15}
          onCommit={onCommit}
          value="1000.5"
        />
      </InTable>,
    );
    const cell = screen.getByRole('button', { name: /Số nguyên tệ/ });
    expect(cell).toHaveTextContent('1.000,50');
    await userEvent.click(cell);
    await userEvent.keyboard('9999999999999998,99{Enter}');
    expect(onCommit.mock.calls).toEqual([['999999999999999.99']]);
  });

  it('shows a number as it was pasted, however long', async () => {
    const onCommit = vi.fn();
    const Cell = () => {
      const [amount, setAmount] = useState<number | null>(null);
      return (
        <GridNumberEditCell
          label="Số tiền"
          maxDigits={15}
          value={amount}
          onCommit={(next) => {
            setAmount(next);
            onCommit(next);
          }}
        />
      );
    };
    render(
      <InTable>
        <Cell />
      </InTable>,
    );
    await userEvent.click(screen.getByRole('button', { name: /Số tiền/ }));
    await userEvent.paste('9999999999999999');
    await userEvent.keyboard('{Enter}');
    expect(onCommit).toHaveBeenCalledWith(10_000_000_000_000_000);
    expect(screen.getByRole('button', { name: /Số tiền/ })).toHaveTextContent(
      '9.999.999.999.999.999',
    );
  });

  it.each([
    ['30.000.000,00', 0, 30_000_000, '30.000.000'],
    ['30,000,000.00', 0, 30_000_000, '30.000.000'],
    ['1,234.56', 2, 1234.56, '1.234,56'],
  ])('saves %s pasted over an amount for what it is', async (text, digits, amount, shown) => {
    const onCommit = vi.fn();
    const Cell = () => {
      const [value, setValue] = useState<number | null>(850_000);
      return (
        <GridNumberEditCell
          fractionDigits={digits}
          label="Số tiền"
          value={value}
          onCommit={(next) => {
            setValue(next);
            onCommit(next);
          }}
        />
      );
    };
    render(
      <InTable>
        <Cell />
      </InTable>,
    );
    await userEvent.click(screen.getByRole('button', { name: /Số tiền/ }));
    await userEvent.paste(text);
    await userEvent.keyboard('{Enter}');
    expect(onCommit.mock.calls).toEqual([[amount]]);
    expect(screen.getByRole('button', { name: /Số tiền/ })).toHaveTextContent(shown);
  });

  describe('a text cell with a limit', () => {
    const CUT = 'Diễn giải tối đa 5 ký tự, phần thừa đã bị cắt';
    const openCell = async (onCommit: (value: string) => void) => {
      render(
        <InTable>
          <GridTextEditCell
            label="Diễn giải"
            limit={{ maxLength: 5, cutNote: CUT }}
            onCommit={onCommit}
            value=""
          />
        </InTable>,
      );
      await userEvent.click(screen.getByRole('button', { name: /Diễn giải/ }));
    };

    it('says a paste was cut, also once Enter closed the editor', async () => {
      const onCommit = vi.fn();
      await openCell(onCommit);
      await userEvent.paste('123456');
      expect(await screen.findByRole('status')).toHaveTextContent(CUT);
      expect(screen.getByRole('textbox', { name: 'Diễn giải' })).toHaveAccessibleDescription(CUT);
      await userEvent.keyboard('{Enter}');
      expect(onCommit).toHaveBeenCalledWith('12345');
      expect(screen.getByRole('button', { name: /Diễn giải/ })).toHaveAccessibleDescription(CUT);
    });

    it.each(['{Backspace}', '{Escape}'])('says it no more after %s', async (key) => {
      await openCell(vi.fn());
      await userEvent.paste('123456');
      await screen.findByRole('status');
      await userEvent.keyboard(key);
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });
  });

  it('saves the account picked in the lookup cell', async () => {
    const onCommit = vi.fn();
    render(
      <InTable>
        <GridLookupEditCell
          codeLabel="Mã"
          emptyText="Không có"
          label="TK Nợ"
          nameLabel="Tên"
          onCommit={onCommit}
          value="6422"
          options={[
            { value: '6422', code: '6422', name: 'Chi phí quản lý' },
            { value: '1111', code: '1111', name: 'Tiền Việt Nam' },
          ]}
        />
      </InTable>,
    );
    await userEvent.click(screen.getByRole('button', { name: /TK Nợ/ }));
    await userEvent.clear(screen.getByRole('combobox', { name: 'TK Nợ' }));
    await userEvent.type(screen.getByRole('combobox', { name: 'TK Nợ' }), '1111{ArrowDown}{Enter}');
    expect(onCommit.mock.calls).toEqual([['1111']]);
  });

  it('opens the editor it is given with the focus in it, and closes it when told', async () => {
    render(
      <InTable>
        <GridCustomEditCell display="14/02/2027" label="Hạn thanh toán">
          {({ close }) => (
            <>
              <input aria-label="Hạn thanh toán" defaultValue="14/02/2027" />
              <button onClick={() => close(true)} type="button">
                Xong
              </button>
            </>
          )}
        </GridCustomEditCell>
      </InTable>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Hạn thanh toán: 14/02/2027' }));
    const hadFocus = document.activeElement === screen.getByRole('textbox');
    await userEvent.click(screen.getByRole('button', { name: 'Xong' }));
    expect([hadFocus, screen.queryByRole('textbox'), document.activeElement?.tagName]).toEqual([
      true,
      null,
      'BUTTON',
    ]);
  });

  it('describes a cell by the label under it, shown or being edited', async () => {
    render(
      <InTable>
        <GridCustomEditCell display="Tiền phạt" label="Hạng mục" tag={<span>Không được trừ</span>}>
          {() => <input aria-label="Hạng mục" />}
        </GridCustomEditCell>
        <GridCustomEditCell display="KT" label="Phòng ban" tag={null}>
          {() => <input aria-label="Phòng ban" />}
        </GridCustomEditCell>
      </InTable>,
    );

    const cell = screen.getByRole('button', { name: 'Hạng mục: Tiền phạt' });
    expect(cell).toHaveAccessibleDescription('Không được trừ');
    expect(screen.getByRole('button', { name: /^Phòng ban/ })).not.toHaveAccessibleDescription();

    await userEvent.click(cell);

    expect(screen.getByRole('textbox', { name: 'Hạng mục' })).toBeInTheDocument();
    expect(screen.getByText('Không được trừ')).toBeInTheDocument();
  });

  it('says what is wrong with a cell in its name and its tooltip', () => {
    render(
      <InTable>
        <GridCustomEditCell display="" label="Nguồn tiền" problem="Đã ngừng dùng">
          {() => <input aria-label="Nguồn tiền" />}
        </GridCustomEditCell>
        <GridCustomEditCell display="TM01" label="Quỹ" problem="Đã khóa">
          {() => <input aria-label="Quỹ" />}
        </GridCustomEditCell>
      </InTable>,
    );
    expect(screen.getByRole('button', { name: 'Nguồn tiền: Đã ngừng dùng' })).toHaveAttribute(
      'title',
      'Đã ngừng dùng',
    );
    expect(screen.getByRole('button', { name: 'Quỹ: TM01. Đã khóa' })).toHaveTextContent('TM01');
  });

  it('closes the editor when the focus leaves the cell, and on Escape', async () => {
    render(
      <>
        <InTable>
          <GridCustomEditCell display="" label="Đối tác">
            {() => <input aria-label="Đối tác" />}
          </GridCustomEditCell>
        </InTable>
        <button type="button">Ngoài bảng</button>
      </>,
    );
    await userEvent.click(screen.getByRole('button', { name: /Đối tác/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Ngoài bảng' }));
    const closedOnLeave = screen.queryByRole('textbox') === null;
    await userEvent.click(screen.getByRole('button', { name: /Đối tác/ }));
    await userEvent.keyboard('{Escape}');
    expect([closedOnLeave, screen.queryByRole('textbox')]).toEqual([true, null]);
  });

  describe('with a list to choose from', () => {
    const onChange = vi.fn();

    beforeEach(async () => {
      onChange.mockClear();
      render(
        <InTable>
          <GridCustomEditCell display="Ghi sổ" label="Loại tỷ giá">
            {({ close }) => (
              <Select
                shouldOpenOnMount
                aria-label="Loại tỷ giá"
                value="book"
                onChange={(event) => {
                  onChange(event.target.value);
                  close(true);
                }}
              >
                <SelectOption value="actual">Thực tế</SelectOption>
                <SelectOption value="book">Ghi sổ</SelectOption>
              </Select>
            )}
          </GridCustomEditCell>
        </InTable>,
      );
      await userEvent.click(screen.getByRole('button', { name: 'Loại tỷ giá: Ghi sổ' }));
    });

    it('opens it with one click, on the option chosen', () => {
      expect(screen.getByRole('listbox', { name: 'Loại tỷ giá' })).toBeVisible();
      expect(screen.getByRole('combobox')).toHaveFocus();
      expect(screen.getByRole('option', { selected: true })).toHaveTextContent('Ghi sổ');
    });

    it('takes a choice from the keyboard and gives the focus back to the cell', async () => {
      await userEvent.keyboard('{ArrowUp}{Enter}');
      expect(onChange.mock.calls).toEqual([['actual']]);
      expect(screen.getByRole('button', { name: 'Loại tỷ giá: Ghi sổ' })).toHaveFocus();
    });

    it('closes on Escape without a change', async () => {
      await userEvent.keyboard('{Escape}');
      expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Loại tỷ giá: Ghi sổ' })).toHaveFocus();
      expect(onChange).not.toHaveBeenCalled();
    });
  });
});
