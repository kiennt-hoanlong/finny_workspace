import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { partnerFixture, partnerPageFixture, renderWithProviders } from '@/test-utils';

import { PartnerCardList } from './partner-card-list';

describe('PartnerCardList', () => {
  it('shows each partner as code and name over its tax code, roles and phone', () => {
    renderWithProviders(<PartnerCardList partners={partnerPageFixture.items} />);

    const [supplier, customer] = screen.getAllByRole('listitem');
    expect(
      within(supplier as HTMLElement).getByRole('link', {
        name: `${partnerFixture.code} · ${partnerFixture.name}`,
      }),
    ).toBeInTheDocument();
    expect(
      within(supplier as HTMLElement).getByText('Tax code 0101234567 · Supplier'),
    ).toBeInTheDocument();
    expect(within(supplier as HTMLElement).getByText('In use')).toBeInTheDocument();
    expect(within(customer as HTMLElement).getByText('Customer')).toBeInTheDocument();
  });

  it('opens the partner', async () => {
    const { router } = renderWithProviders(<PartnerCardList partners={[partnerFixture]} />);

    await userEvent.click(screen.getByRole('link'));

    expect(router.state.location.pathname).toBe(`/catalogs/partners/${partnerFixture.id}`);
  });
});
