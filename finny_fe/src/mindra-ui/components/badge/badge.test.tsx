import { render, screen } from '@testing-library/react';

import { Badge, BADGE_VARIANTS } from './badge';

describe('Badge', () => {
  it('shows its label', () => {
    render(<Badge>Đã ghi sổ</Badge>);
    expect(screen.getByText('Đã ghi sổ')).toBeInTheDocument();
  });

  it('gives each of the 7 Figma variants its own look', () => {
    const classes = BADGE_VARIANTS.map((variant) => {
      const { container } = render(<Badge variant={variant}>x</Badge>);
      return container.firstElementChild?.className;
    });
    expect([classes.length, new Set(classes).size]).toEqual([7, 7]);
  });
});
