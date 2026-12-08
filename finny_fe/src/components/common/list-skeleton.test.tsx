import { render, screen } from '@testing-library/react';

import { ListSkeleton } from './list-skeleton';

describe('ListSkeleton', () => {
  it('renders five placeholder rows by default', () => {
    render(<ListSkeleton />);
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
  });

  it('renders the requested number of rows', () => {
    render(<ListSkeleton rows={2} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });
});
