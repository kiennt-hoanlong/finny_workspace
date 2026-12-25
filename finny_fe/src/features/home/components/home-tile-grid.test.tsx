import { screen, within } from '@testing-library/react';

import { EHomeTileId } from '@/constants';
import { renderWithProviders } from '@/test-utils';

import { sortHomeTiles } from '../tiles';
import { HomeTileGrid } from './home-tile-grid';

import type { IHomeTile } from '@/constants';

const departments: IHomeTile = {
  id: EHomeTileId.Departments,
  title: 'Departments',
  description: 'The tree of departments',
  to: '/system/departments',
};

/** What the hook of another feature answers for the requests that wait (TASK-1319). */
const pendingApprovalsOf = (count: number): IHomeTile | null =>
  count === 0
    ? null
    : {
        id: EHomeTileId.PendingApprovals,
        title: 'Waiting for me',
        figure: `${count} requests`,
        to: '/approvals',
      };

const renderGrid = (tiles: (IHomeTile | null)[]) =>
  renderWithProviders(<HomeTileGrid tiles={sortHomeTiles(tiles)} />);

describe('HomeTileGrid', () => {
  it('shows a tile as a link to its screen, with its description (H01)', () => {
    renderGrid([departments]);

    const tile = screen.getByRole('listitem');
    expect(within(tile).getByRole('heading', { name: 'Departments' })).toBeInTheDocument();
    expect(within(tile).getByRole('link', { name: 'Departments' })).toHaveAttribute(
      'href',
      '/system/departments',
    );
    expect(tile).toHaveTextContent(/^DepartmentsThe tree of departments$/);
  });

  it('shows the figure of a tile another feature hands in, for a user with no tile (E06)', () => {
    renderGrid([pendingApprovalsOf(2)]);

    expect(screen.getByRole('listitem')).toHaveTextContent(/^Waiting for me2 requests$/);
  });

  it('puts that tile after those of the roles (E06)', () => {
    renderGrid([pendingApprovalsOf(2), departments]);

    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Departments',
      'Waiting for me',
    ]);
  });

  it('shows nothing at all, not even an empty list, when no tile is left (E04, E06)', () => {
    renderGrid([pendingApprovalsOf(0)]);

    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(screen.queryByText('0')).not.toBeInTheDocument();
  });
});
