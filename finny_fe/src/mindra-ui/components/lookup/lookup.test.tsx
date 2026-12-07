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
