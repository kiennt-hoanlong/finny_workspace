import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderWithProviders } from '@/test-utils';

import { BankLookup } from './bank-lookup';

import type { IBank } from '@finny/shared';
import type { SyntheticEvent } from 'react';

/** Banks as the catalogue loads them (migration of 10/12), in the order of their short names. */
const BANKS: IBank[] = [
  {
    id: 'BIDC',
    code: 'BIDC',
    name: 'Ngân hàng Đầu Tư Và Phát Triển Campuchia - Chi nhánh Hà Nội',
    shortName: 'BIDC',
    swiftCode: null,
  },
  {
    id: 'BIDV',
    code: 'BIDV',
    name: 'Ngân hàng TMCP Đầu tư và Phát triển Việt Nam',
    shortName: 'BIDV',
    swiftCode: 'BIDVVNVX',
  },
  {
    id: 'CBB',
    code: 'CBB',
    name: 'Ngân hàng Thương mại trách nhiệm hữu hạn một thành viên Ngoại thương Công nghệ số (Vietcombank Neo Limited)',
    shortName: 'CBBank',
    swiftCode: 'GTBAVNVX',
  },
  {
    id: 'ICBC',
    code: 'ICBC',
    name: 'Ngân hàng Công thương Trung Quốc – Chi nhánh thành phố Hà Nội',
    shortName: 'ICBC',
    swiftCode: null,
  },
  {
    id: 'PVCB',
    code: 'PVCB',
    name: 'Ngân hàng TMCP Đại Chúng Việt Nam',
    shortName: 'PVcomBank',
    swiftCode: 'WBVNVNVX',
  },
  {
    id: 'SGICB',
    code: 'SGICB',
    name: 'Ngân hàng TMCP Sài Gòn Công Thương',
    shortName: 'SaigonBank',
    swiftCode: 'SBITVNVX',
  },
  {
    id: 'VCCB',
    code: 'VCCB',
    name: 'Ngân hàng TMCP Bản Việt',
    shortName: 'VietCapitalBank',
    swiftCode: 'VCBCVNVX',
  },
  {
    id: 'VCB',
    code: 'VCB',
    name: 'Ngân hàng TMCP Ngoại Thương Việt Nam',
    shortName: 'Vietcombank',
    swiftCode: 'BFTVVNVX',
  },
  {
    id: 'ICB',
    code: 'ICB',
    name: 'Ngân hàng TMCP Công thương Việt Nam',
    shortName: 'VietinBank',
    swiftCode: 'ICBVVNVX',
  },
];

/** Short names of the rows the list keeps for `query`, top first. */
const search = async (field: HTMLElement, query: string) => {
  await userEvent.clear(field);
  await userEvent.type(field, query);
  return within(screen.getByRole('listbox'))
    .queryAllByRole('option')
    .map((option) => option.firstElementChild?.textContent);
};

beforeAll(() => {
  // jsdom has no layout: the lookup scrolls its active row into view.
  Element.prototype.scrollIntoView = vi.fn();
});

describe('BankLookup', () => {
  it('puts the bank meant first, with the names of the real catalogue (QT-31 d)', async () => {
    renderWithProviders(<BankLookup aria-label="Bank" banks={BANKS} />);
    const field = screen.getByRole('combobox', { name: 'Bank' });

    // Called exactly that, then the banks that only have it somewhere (a code, a SWIFT code).
    expect(await search(field, 'VCB')).toEqual(['Vietcombank', 'PVcomBank', 'VietCapitalBank']);
    // Full names past "Ngân hàng TMCP…": the one the text covers more of comes first.
    expect(await search(field, 'ngoai thuong')).toEqual(['Vietcombank', 'CBBank']);
    expect(await search(field, 'cong thuong')).toEqual(['VietinBank', 'ICBC', 'SaigonBank']);
    expect(await search(field, 'dau tu')).toEqual(['BIDV', 'BIDC']);
    // Equal matches keep the order of the catalogue.
    expect(await search(field, 'bid')).toEqual(['BIDC', 'BIDV']);
  });

  it('does not send its form on Enter while the list has no row to take', async () => {
    const handleSubmit = vi.fn((event: SyntheticEvent) => event.preventDefault());
    renderWithProviders(
      <form onSubmit={handleSubmit}>
        <BankLookup aria-label="Bank" banks={BANKS} />
        <button type="submit">Save</button>
      </form>,
    );

    await userEvent.type(screen.getByRole('combobox', { name: 'Bank' }), 'zzz{Enter}');
    expect(handleSubmit).not.toHaveBeenCalled();

    // Once the list is closed, Enter sends the form as in any other field.
    await userEvent.keyboard('{Escape}{Enter}');
    expect(handleSubmit).toHaveBeenCalledTimes(1);
  });
});
