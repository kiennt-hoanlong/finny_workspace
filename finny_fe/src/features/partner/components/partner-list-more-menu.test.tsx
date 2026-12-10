import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderWithProviders } from '@/test-utils';

import { PartnerListMoreMenu } from './partner-list-more-menu';

describe('PartnerListMoreMenu', () => {
  it('opens the Excel import from the "…" button', async () => {
    const { router } = renderWithProviders(<PartnerListMoreMenu />, {
      route: '/catalogs/partners',
    });

    await userEvent.click(screen.getByRole('button', { name: 'More actions' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Import from Excel' }));

    expect(router.state.location.pathname).toBe('/catalogs/partners/import');
  });
});
