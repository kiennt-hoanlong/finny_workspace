import { createRef } from 'react';

import { act, screen, within } from '@testing-library/react';

import { renderWithProviders } from '@/test-utils';

import { PartnerSectionCard } from './partner-section-card';

describe('PartnerSectionCard', () => {
  it('is a region named by its title, with its note and its buttons in the header', () => {
    renderWithProviders(
      <PartnerSectionCard
        actions={<button type="button">Add account</button>}
        note="Filled in when paying out"
        title="Bank accounts"
      >
        <p>No account yet</p>
      </PartnerSectionCard>,
    );

    const card = screen.getByRole('region', { name: 'Bank accounts' });
    expect(within(card).getByText('Filled in when paying out')).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Add account' })).toBeInTheDocument();
    expect(within(card).getByText('No account yet')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Bank accounts' })).not.toHaveAttribute('tabindex');
  });

  it('can give its title the focus, which Tab does not stop at', () => {
    const titleRef = createRef<HTMLHeadingElement>();
    renderWithProviders(
      <PartnerSectionCard title="Other names" titleRef={titleRef}>
        <p>No other name yet</p>
      </PartnerSectionCard>,
    );

    act(() => titleRef.current?.focus());

    const title = screen.getByRole('heading', { name: 'Other names' });
    expect(title).toHaveFocus();
    expect(title).toHaveAttribute('tabindex', '-1');
  });
});
