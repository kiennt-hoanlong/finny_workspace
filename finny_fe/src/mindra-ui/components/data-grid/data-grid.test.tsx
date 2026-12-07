import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {
  DataGrid,
  GridBody,
  GridCell,
  GridCheckboxCell,
  GridCheckboxHeaderCell,
  GridFoot,
  GridHead,
  GridHeaderCell,
  GridRow,
} from './data-grid';
import { useRowSelection } from './use-row-selection';

const VOUCHERS = [
  { id: 'pc1', number: 'PC00125', amount: '1.200.000' },
  { id: 'pc2', number: 'PC00126', amount: '850.000' },
];

const VoucherGrid = () => {
  const selection = useRowSelection(VOUCHERS.map((voucher) => voucher.id));
  return (
    <DataGrid aria-label="Phiếu chi">
      <GridHead>
        <GridRow>
          <GridCheckboxHeaderCell
            checked={selection.allState === 'all'}
            indeterminate={selection.allState === 'some'}
            label="Chọn tất cả"
            onChange={selection.toggleAll}
          />
          <GridHeaderCell>Số chứng từ</GridHeaderCell>
          <GridHeaderCell type="number">Số tiền</GridHeaderCell>
        </GridRow>
      </GridHead>
      <GridBody>
        {VOUCHERS.map((voucher) => (
          <GridRow key={voucher.id} isSelected={selection.isSelected(voucher.id)}>
            <GridCheckboxCell
              checked={selection.isSelected(voucher.id)}
              label={`Chọn ${voucher.number}`}
              onChange={() => selection.toggle(voucher.id)}
            />
            <GridCell type="link">
              <a href={`/vouchers/${voucher.id}`}>{voucher.number}</a>
            </GridCell>
            <GridCell type="number">{voucher.amount}</GridCell>
          </GridRow>
        ))}
      </GridBody>
      <GridFoot>
        <GridRow>
          <GridCell type="total" />
          <GridCell type="total">Tổng cộng</GridCell>
          <GridCell type="total">2.050.000</GridCell>
        </GridRow>
      </GridFoot>
    </DataGrid>
  );
};

describe('DataGrid', () => {
  it('is a table with column headers, rows and a total row', () => {
    render(<VoucherGrid />);
    const table = screen.getByRole('table', { name: 'Phiếu chi' });
    expect([
      within(table).getAllByRole('columnheader').length,
      within(table).getAllByRole('row').length,
      within(table).getByRole('link', { name: 'PC00125' }).getAttribute('href'),
    ]).toEqual([3, 4, '/vouchers/pc1']);
  });

  it('marks a row selected when its checkbox is ticked', async () => {
    render(<VoucherGrid />);
    await userEvent.click(screen.getByRole('checkbox', { name: 'Chọn PC00126' }));
    const rows = screen.getAllByRole('row');
    expect(rows.map((row) => row.getAttribute('aria-selected'))).toEqual([
      null,
      'false',
      'true',
      null,
    ]);
  });

  it('shows a partial header checkbox, then selects every row from it', async () => {
    render(<VoucherGrid />);
    await userEvent.click(screen.getByRole('checkbox', { name: 'Chọn PC00125' }));
    const header = screen.getByRole('checkbox', { name: 'Chọn tất cả' });
    const wasPartial = (header as HTMLInputElement).indeterminate;
    await userEvent.click(header);
    expect([
      wasPartial,
      screen.getAllByRole('checkbox').every((box) => (box as HTMLInputElement).checked),
    ]).toEqual([true, true]);
  });

  it('gives number and total columns their own alignment and look', () => {
    render(<VoucherGrid />);
    const [, , amountHeader] = screen.getAllByRole('columnheader');
    const [, numberHeader] = screen.getAllByRole('columnheader');
    expect(amountHeader?.className).not.toBe(numberHeader?.className);
  });
});
