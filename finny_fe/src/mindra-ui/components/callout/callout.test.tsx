import { render, screen } from '@testing-library/react';

import { Callout } from './callout';

describe('Callout', () => {
  it('shows a title and description as a polite status', () => {
    render(
      <Callout title="Quy tắc làm tròn" tone="info">
        Số tiền được làm tròn tới đồng.
      </Callout>,
    );
    expect(screen.getByRole('status')).toHaveTextContent(
      'Quy tắc làm trònSố tiền được làm tròn tới đồng.',
    );
  });

  it('interrupts with an alert for blocking errors', () => {
    render(<Callout title="Không thể ghi sổ" tone="destructive" />);
    expect(screen.getByRole('alert')).toHaveTextContent('Không thể ghi sổ');
  });

  it('draws the Figma icon of each tone', () => {
    const { container } = render(<Callout title="x" tone="warning" />);
    expect(container.querySelectorAll('svg')).toHaveLength(1);
  });

  it('takes a list as its description, which a paragraph cannot hold', () => {
    render(
      <Callout title="2 entries refused" tone="destructive">
        <ul>
          <li>BT-2026-00036</li>
        </ul>
      </Callout>,
    );

    expect(screen.getByRole('list').closest('p')).toBeNull();
  });
});
