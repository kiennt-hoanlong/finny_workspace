import { render, screen } from '@testing-library/react';

import { RecordCard } from './record-card';

describe('RecordCard', () => {
  it('shows the record the way a grid row would on mobile', () => {
    render(
      <RecordCard
        amount="1.500.000"
        description="Chi bảo dưỡng điều hoà"
        meta="06/12/2026 · Điện lạnh Hoà Phát"
        status="Chưa ghi sổ"
        title="PC00125"
      />,
    );
    expect(screen.getByRole('article')).toHaveTextContent(
      'PC001251.500.000Chi bảo dưỡng điều hoà06/12/2026 · Điện lạnh Hoà PhátChưa ghi sổ',
    );
  });

  it('leaves out the description and status when not given', () => {
    render(<RecordCard amount="1.500.000" meta="06/12/2026" title="PC00125" />);
    expect(screen.getByRole('article')).toHaveTextContent('PC001251.500.00006/12/2026');
  });
});
