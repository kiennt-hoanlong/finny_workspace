import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { getCssDeclarations, readCss } from '../../testing';
import { MenuItem } from '../menu';
import { GridActionsCell } from './actions-cell';
import { DataGrid, GridBody, GridRow } from './data-grid';

const css = readCss('components/data-grid/data-grid.module.css');

const renderRow = () => {
  const onDelete = vi.fn<(voucher: string) => void>();
  render(
    <DataGrid>
      <GridBody>
        <GridRow>
          <GridActionsCell label="Xem" menuLabel="Xem PC00125">
            <MenuItem onSelect={() => onDelete('PC00125')} variant="destructive">
              Xoá
            </MenuItem>
          </GridActionsCell>
        </GridRow>
      </GridBody>
    </DataGrid>,
  );
  return { onDelete, trigger: screen.getByRole('button', { name: 'Xem PC00125' }) };
};

describe('GridActionsCell', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows its label and opens the row actions menu', async () => {
    const { trigger } = renderRow();
    await userEvent.click(trigger);
    expect([trigger.textContent, screen.getByRole('menu', { name: 'Xem PC00125' })]).toEqual([
      'Xem',
      expect.anything(),
    ]);
  });

  it('runs the chosen action for its row and closes the menu', async () => {
    const { trigger, onDelete } = renderRow();
    await userEvent.click(trigger);
    await userEvent.click(screen.getByRole('menuitem', { name: 'Xoá' }));
    expect([onDelete.mock.calls, screen.queryByRole('menu')]).toEqual([[['PC00125']], null]);
  });

  it('lines the menu up with the right edge of the cell', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function getBox(
      this: HTMLElement,
    ) {
      if (this.tagName === 'TD') return new DOMRect(400, 300, 160, 32);
      if (this.tagName === 'BUTTON') return new DOMRect(408, 307, 44, 18);
      return new DOMRect(0, 0, 184, 211);
    });
    const { trigger } = renderRow();
    await userEvent.click(trigger);
    expect(screen.getByRole('menu').style.left).toBe('376px');
  });

  it('fills the cell with accent while its menu is open (Figma State=Open)', () => {
    expect(getCssDeclarations(css, ".actions:has([aria-expanded='true'])").background).toBe(
      'var(--mindra-accent)',
    );
  });

  it('keeps the open color on a selected row under the pointer', () => {
    // The menu sits inside the row, so the row stays :hover while the pointer is on the menu.
    expect(
      getCssDeclarations(css, ".selected:hover > .actions:has([aria-expanded='true'])").background,
    ).toBe('var(--mindra-accent)');
  });
});
