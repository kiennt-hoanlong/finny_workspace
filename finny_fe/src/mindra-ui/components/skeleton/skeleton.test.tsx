import { render, screen } from '@testing-library/react';

import { Skeleton } from './skeleton';

describe('Skeleton', () => {
  it('keeps the props of the caller, such as aria-busy', () => {
    render(<Skeleton aria-busy="true" aria-label="Đang tải" />);
    expect(screen.getByLabelText('Đang tải')).toHaveAttribute('aria-busy', 'true');
  });
});
