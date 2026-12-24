import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { GridSortHeaderCell } from './sort-header-cell';

import type { TGridSortDirection } from './sort-header-cell';

const renderHeader = (sorted: TGridSortDirection | null) => {
  const onSort = vi.fn();
  render(
    <table>
      <thead>
        <tr>
          <GridSortHeaderCell onSort={onSort} sorted={sorted}>
            Mã
          </GridSortHeaderCell>
        </tr>
      </thead>
    </table>,
  );
  return onSort;
};

describe('GridSortHeaderCell', () => {
  it.each([
    ['asc', 'ascending'],
    ['desc', 'descending'],
  ] as const)('announces a column sorted %s', (sorted, announced) => {
    renderHeader(sorted);

    expect(screen.getByRole('columnheader', { name: 'Mã' })).toHaveAttribute(
      'aria-sort',
      announced,
    );
  });

  it('announces nothing for another column, and tells when it is pressed', async () => {
    const onSort = renderHeader(null);

    expect(screen.getByRole('columnheader', { name: 'Mã' })).not.toHaveAttribute('aria-sort');
    await userEvent.click(screen.getByRole('button', { name: 'Mã' }));

    expect(onSort).toHaveBeenCalledTimes(1);
  });
});
