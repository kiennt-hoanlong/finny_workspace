import { render, screen } from '@testing-library/react';

import { KPI_TONES, KpiTile } from './kpi-tile';

describe('KpiTile', () => {
  it('shows the label and the value', () => {
    render(<KpiTile label="Tổng thu" tone="income" value="125.000.000" />);
    expect(screen.getByRole('group', { name: 'Tổng thu' })).toHaveTextContent(
      'Tổng thu125.000.000',
    );
  });

  it('gives each tone of Figma its own look', () => {
    const classes = KPI_TONES.map((tone) => {
      const { container } = render(<KpiTile label={tone} tone={tone} value="0" />);
      return container.firstElementChild?.className;
    });
    expect(new Set(classes).size).toBe(3);
  });
});
