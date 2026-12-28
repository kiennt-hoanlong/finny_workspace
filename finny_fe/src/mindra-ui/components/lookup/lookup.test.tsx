import { useState } from 'react';

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { Lookup } from './lookup';

import type { ILookupOption } from './lookup-view';

const ACCOUNTS: ILookupOption[] = [
  { value: 'a1111', code: '1111', name: 'Tiền Việt Nam' },
  { value: 'a1112', code: '1112', name: 'Ngoại tệ' },
  { value: 'a1121', code: '1121', name: 'Tiền gửi ngân hàng' },
  { value: 'a2111', code: '2111', name: 'Nhà cửa, vật kiến trúc' },
];

const renderLookup = (onValueChange = vi.fn()) => {
  render(
    <Lookup
      aria-label="TK Nợ"
      codeLabel="Mã"
      emptyText="Không có kết quả"
      nameLabel="Tên"
      onValueChange={onValueChange}
      options={ACCOUNTS}
    />,
  );
  return onValueChange;
};

const getInput = () => screen.getByRole('combobox', { name: 'TK Nợ' });
const getOptionTexts = () =>
  within(screen.getByRole('listbox'))
    .getAllByRole('option')
    .map((option) => option.textContent);

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

describe('Lookup', () => {
  it('filters codes by prefix and names without accents', async () => {
    renderLookup();
    await userEvent.type(getInput(), '111');
    const byCode = getOptionTexts();
    await userEvent.clear(getInput());
    await userEvent.type(getInput(), 'tien gui');
    expect([byCode, getOptionTexts()]).toEqual([
      ['1111Tiền Việt Nam', '1112Ngoại tệ'],
      ['1121Tiền gửi ngân hàng'],
    ]);
  });

  it('is fully usable with the keyboard', async () => {
    const onValueChange = renderLookup();
    getInput().focus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    const activeId = getInput().getAttribute('aria-activedescendant') ?? '';
    const activeText = document.getElementById(activeId)?.textContent;
    await userEvent.keyboard('{Enter}');
    expect([
      activeText,
      getInput(),
      onValueChange.mock.lastCall,
      screen.queryByRole('listbox'),
    ]).toEqual([
      '1112Ngoại tệ',
      expect.objectContaining({ value: '1112' }),
      ['a1112', ACCOUNTS[1]],
      null,
    ]);
  });

  it('closes on Escape and keeps the previous value', async () => {
    const onValueChange = renderLookup();
    await userEvent.type(getInput(), '2111');
    await userEvent.keyboard('{Escape}');
    expect([getInput().getAttribute('aria-expanded'), getInput(), onValueChange]).toEqual([
      'false',
      expect.objectContaining({ value: '' }),
      expect.objectContaining({ mock: expect.objectContaining({ calls: [] }) }),
    ]);
  });

  it('selects an option on click and shows the code | name header', async () => {
    const onValueChange = renderLookup();
    await userEvent.click(getInput());
    const header = screen.getByText('Mã').parentElement?.textContent;
    await userEvent.click(screen.getByRole('option', { name: /Tiền gửi ngân hàng/ }));
    expect([header, getInput(), onValueChange.mock.lastCall?.[0]]).toEqual([
      'MãTên',
      expect.objectContaining({ value: '1121' }),
      'a1121',
    ]);
  });

  it('opens and closes from a press on the ▾, keeping the focus in the field', async () => {
    const { container } = render(
      <Lookup
        aria-label="TK Nợ"
        codeLabel="Mã"
        emptyText="Không có kết quả"
        nameLabel="Tên"
        options={ACCOUNTS}
      />,
    );
    const chevron = container.querySelector('svg');
    if (!chevron) throw new Error('The field has no ▾');

    await userEvent.click(chevron);
    expect(getInput()).toHaveFocus();
    expect(getInput()).toHaveAttribute('aria-expanded', 'true');

    await userEvent.click(chevron);
    expect(getInput()).toHaveFocus();
    expect(getInput()).toHaveAttribute('aria-expanded', 'false');
  });

  it('puts the best matches first with rankOption, the others in the order of the options', async () => {
    render(
      <Lookup
        aria-label="Mã"
        codeLabel="Mã"
        emptyText="Không có kết quả"
        filterOption={(option, query) => `${option.code} ${option.name}`.includes(query)}
        nameLabel="Tên"
        rankOption={(option, query) => (option.code === query ? 0 : 1)}
        options={[
          { value: 'xab', code: 'XAB', name: 'Một' },
          { value: 'abc', code: 'ABC', name: 'Hai' },
          { value: 'ab', code: 'AB', name: 'Ba' },
          { value: 'y', code: 'Y', name: 'Bốn AB' },
          { value: 'z', code: 'Z', name: 'Năm' },
        ]}
      />,
    );
    const field = screen.getByRole('combobox', { name: 'Mã' });
    await userEvent.click(field);
    expect(getOptionTexts()).toEqual(['XABMột', 'ABCHai', 'ABBa', 'YBốn AB', 'ZNăm']);

    await userEvent.type(field, 'AB');
    expect(getOptionTexts()).toEqual(['ABBa', 'XABMột', 'ABCHai', 'YBốn AB']);
    await userEvent.keyboard('{Enter}');
    expect(field).toHaveValue('AB');
  });

  it('shows the column of detailLabel between the code and the name', async () => {
    render(
      <Lookup
        aria-label="Ngân hàng"
        codeLabel="Tên viết tắt"
        detailLabel="Mã SWIFT"
        emptyText="Không có kết quả"
        nameLabel="Tên đầy đủ"
        options={[
          { value: 'b1', code: 'Vietcombank', detail: 'BFTVVNVX', name: 'Ngân hàng Ngoại Thương' },
          { value: 'b2', code: 'Woori', name: 'Ngân hàng Woori' },
        ]}
      />,
    );
    await userEvent.click(screen.getByRole('combobox', { name: 'Ngân hàng' }));

    expect(screen.getByText('Tên viết tắt').parentElement?.textContent).toBe(
      'Tên viết tắtMã SWIFTTên đầy đủ',
    );
    expect(getOptionTexts()).toEqual([
      'VietcombankBFTVVNVXNgân hàng Ngoại Thương',
      'WooriNgân hàng Woori',
    ]);
  });

  it('draws the heading of a group above its first option', async () => {
    render(
      <Lookup
        aria-label="TK"
        codeLabel="Mã"
        emptyText="Không có kết quả"
        nameLabel="Tên"
        options={[
          { value: 'a1111', code: '1111', name: 'Tiền Việt Nam', group: 'Gợi ý' },
          { value: 'a1121', code: '1121', name: 'Tiền gửi ngân hàng', group: 'Gợi ý' },
          { value: 'a131', code: '131', name: 'Phải thu của khách hàng' },
        ]}
      />,
    );
    await userEvent.click(screen.getByRole('combobox', { name: 'TK' }));

    expect(screen.getAllByText('Gợi ý')).toHaveLength(1);
    expect(getOptionTexts()).toEqual([
      '1111Tiền Việt Nam',
      '1121Tiền gửi ngân hàng',
      '131Phải thu của khách hàng',
    ]);
  });

  it('says so when nothing matches', async () => {
    renderLookup();
    await userEvent.type(getInput(), 'zzz');
    expect(screen.getByText('Không có kết quả')).toBeInTheDocument();
  });

  it('shows the loading text and reports the query while the caller searches the server', async () => {
    const onQueryChange = vi.fn();
    render(
      <Lookup
        isLoading
        aria-label="Đối tượng"
        codeLabel="Mã"
        emptyText="Không có kết quả"
        loadingText="Đang tìm…"
        nameLabel="Tên"
        onQueryChange={onQueryChange}
        options={ACCOUNTS}
      />,
    );
    await userEvent.type(screen.getByRole('combobox', { name: 'Đối tượng' }), 'mi');
    expect([
      screen.getByRole('status').textContent,
      screen.queryAllByRole('option'),
      onQueryChange.mock.lastCall,
    ]).toEqual(['Đang tìm…', [], ['mi']]);
  });

  it('still runs the keyboard handling when the caller adds its own onKeyDown', async () => {
    const seen: boolean[] = [];
    render(
      <Lookup
        aria-label="TK Có"
        codeLabel="Mã"
        emptyText="Không có kết quả"
        nameLabel="Tên"
        onKeyDown={(event) => seen.push(event.defaultPrevented)}
        options={ACCOUNTS}
      />,
    );
    screen.getByRole('combobox', { name: 'TK Có' }).focus();
    await userEvent.keyboard('{ArrowDown}{Escape}');
    expect([screen.queryByRole('listbox'), seen]).toEqual([null, [true, true]]);
  });

  it('keeps the typed text when the field is clicked again', async () => {
    renderLookup();
    await userEvent.type(getInput(), 'tien');
    await userEvent.click(getInput());
    expect([getInput(), screen.getByRole('listbox')]).toEqual([
      expect.objectContaining({ value: 'tien' }),
      expect.anything(),
    ]);
  });

  it('shows the selected option as formatSelected says while closed, its code while open', async () => {
    render(
      <Lookup
        aria-label="TK Nợ"
        codeLabel="Mã"
        defaultValue="a1121"
        emptyText="Không có kết quả"
        formatSelected={(option) => `${option.code} · ${option.name}`}
        nameLabel="Tên"
        options={ACCOUNTS}
      />,
    );
    const getText = () => screen.getByRole<HTMLInputElement>('combobox', { name: 'TK Nợ' }).value;
    const closed = getText();
    await userEvent.click(getInput());
    const open = getText();
    await userEvent.keyboard('{Escape}');
    expect([closed, open, getText()]).toEqual([
      '1121 · Tiền gửi ngân hàng',
      '1121',
      '1121 · Tiền gửi ngân hàng',
    ]);
  });

  it('tells the caller when its list opens and when it closes', async () => {
    const onOpenChange = vi.fn();
    render(
      <Lookup
        aria-label="TK Nợ"
        codeLabel="Mã"
        emptyText="Không có kết quả"
        nameLabel="Tên"
        onOpenChange={onOpenChange}
        options={ACCOUNTS}
      />,
    );
    await userEvent.type(getInput(), '11');
    await userEvent.keyboard('{Escape}');
    await userEvent.tab();
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  });

  describe('typed text (typedText)', () => {
    interface IHeld {
      value: string | null;
      typed: string;
    }
    const held: { current: IHeld } = { current: { value: null, typed: '' } };

    /** A form that holds what the lookup reports, as its callers do. */
    const FreeLookup = ({ start }: { start: IHeld }) => {
      const [state, setState] = useState(start);
      held.current = state;
      return (
        <Lookup
          aria-label="TK Nợ"
          codeLabel="Mã"
          emptyText="Không có kết quả"
          maxLength={10}
          nameLabel="Tên"
          onTypedTextChange={(typed) => setState((now) => ({ ...now, typed }))}
          onValueChange={(value) => setState((now) => ({ ...now, value }))}
          options={ACCOUNTS}
          typedText={state.typed}
          value={state.value}
        />
      );
    };
    const renderFree = (start: Partial<IHeld> = {}) =>
      render(<FreeLookup start={{ value: null, typed: '', ...start }} />);

    it('keeps on blur a text that matches no row, reported as it is typed', async () => {
      renderFree();
      await userEvent.type(getInput(), 'MoMo');
      expect(held.current).toEqual({ value: null, typed: 'MoMo' });
      await userEvent.tab();
      expect(getInput()).toHaveValue('MoMo');
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
      expect(held.current).toEqual({ value: null, typed: 'MoMo' });
    });

    it('keeps on blur a text that matches rows none of which was picked', async () => {
      renderFree();
      await userEvent.type(getInput(), '111');
      await userEvent.tab();
      expect(getInput()).toHaveValue('111');
      expect(held.current).toEqual({ value: null, typed: '111' });
    });

    it('keeps the text on Escape, and on Enter when no row can be taken', async () => {
      renderFree();
      await userEvent.type(getInput(), 'tien{Escape}');
      expect(getInput()).toHaveValue('tien');
      expect(getInput()).toHaveAttribute('aria-expanded', 'false');
      await userEvent.type(getInput(), ' le{Enter}');
      expect(getInput()).toHaveValue('tien le');
      expect(getInput()).toHaveAttribute('aria-expanded', 'false');
      expect(held.current).toEqual({ value: null, typed: 'tien le' });
    });

    it('picks a row with the keyboard, which drops the text', async () => {
      renderFree();
      await userEvent.type(getInput(), '111{ArrowDown}{Enter}');
      expect(getInput()).toHaveValue('1112');
      expect(held.current).toEqual({ value: 'a1112', typed: '' });
    });

    it('goes from a picked row to a typed text and back', async () => {
      renderFree({ value: 'a1112' });
      expect(getInput()).toHaveValue('1112');
      await userEvent.clear(getInput());
      await userEvent.type(getInput(), 'gui');
      expect(held.current).toEqual({ value: null, typed: 'gui' });
      await userEvent.click(screen.getByRole('option', { name: /Tiền gửi/ }));
      expect(held.current).toEqual({ value: 'a1121', typed: '' });
      await userEvent.tab();
      expect(getInput()).toHaveValue('1121');
    });

    it('clears a picked row and a typed text when the field is emptied', async () => {
      const { unmount } = renderFree({ value: 'a1112' });
      await userEvent.clear(getInput());
      await userEvent.tab();
      expect(getInput()).toHaveValue('');
      expect(held.current).toEqual({ value: null, typed: '' });
      unmount();

      renderFree({ typed: 'MoMo' });
      await userEvent.clear(getInput());
      await userEvent.tab();
      expect(getInput()).toHaveValue('');
      expect(held.current).toEqual({ value: null, typed: '' });
    });

    it('opens again on the rows that match the text, so Enter takes no other row', async () => {
      renderFree({ typed: 'gui' });
      await userEvent.click(getInput());
      expect(getOptionTexts()).toEqual(['1121Tiền gửi ngân hàng']);
    });

    it('opens on every row when a row is picked', async () => {
      renderFree({ value: 'a1112' });
      await userEvent.click(getInput());
      expect(getOptionTexts()).toHaveLength(ACCOUNTS.length);
    });

    it('takes no more than maxLength, typed or pasted', async () => {
      renderFree();
      await userEvent.type(getInput(), 'x'.repeat(12));
      expect(held.current.typed).toBe('x'.repeat(10));
      await userEvent.clear(getInput());
      await userEvent.paste('y'.repeat(12));
      await userEvent.tab();
      expect(getInput()).toHaveValue('y'.repeat(10));
      expect(held.current.typed).toBe('y'.repeat(10));
    });
  });

  it('without typedText, drops on blur a text that was not picked and keeps the value', async () => {
    const onValueChange = renderLookup();
    await userEvent.type(getInput(), '1121{Enter}');
    await userEvent.clear(getInput());
    await userEvent.type(getInput(), 'MoMo');
    await userEvent.tab();
    expect(getInput()).toHaveValue('1121');
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });

  describe('menu alignment (Figma Align)', () => {
    afterEach(() => vi.restoreAllMocks());

    /** Field 160px wide at x = 500; menu 360px wide (Figma Lookup Menu). */
    const openWithBoxes = async (align?: 'start' | 'end') => {
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function getBox(
        this: HTMLElement,
      ) {
        return this.querySelector('[role="combobox"]')
          ? new DOMRect(500, 300, 160, 32)
          : new DOMRect(0, 0, 360, 206);
      });
      render(
        <Lookup
          align={align}
          aria-label="TK Nợ"
          codeLabel="Mã"
          emptyText="Không có kết quả"
          nameLabel="Tên"
          options={ACCOUNTS}
        />,
      );
      await userEvent.click(getInput());
      return screen.getByRole('listbox').parentElement?.style.left;
    };

    it('lines the menu up with the left edge of the field by default', async () => {
      expect(await openWithBoxes()).toBe('500px');
    });

    it('lines the menu up with the right edge of the field for align="end"', async () => {
      expect(await openWithBoxes('end')).toBe('300px');
    });
  });
});
