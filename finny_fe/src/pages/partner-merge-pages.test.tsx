import { screen, waitFor, within } from '@testing-library/react';
import { Route, Routes } from 'react-router';

import { renderWithProviders } from '@/test-utils';

import { PartnerMergeSuggestionsPage } from './partner-merge-suggestions-page';

/** The merge pages on the paths the router gives them. */
const renderAt = (route: string) =>
  renderWithProviders(
    <Routes>
      <Route element={<PartnerMergeSuggestionsPage />} path="catalogs/partners/merge-suggestions" />
    </Routes>,
    { route },
  );

describe('PartnerMergeSuggestionsPage', () => {
  it('shows its title, how it is sorted and the way back to the partner list', async () => {
    renderAt('/catalogs/partners/merge-suggestions');

    expect(
      screen.getByRole('heading', { level: 1, name: 'Merge suggestions' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Oldest first')).toBeInTheDocument();
    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(breadcrumb).getByRole('link', { name: 'Partner directory' })).toHaveAttribute(
      'href',
      '/catalogs/partners',
    );
    expect(within(breadcrumb).getByText('Merge suggestions')).toHaveAttribute(
      'aria-current',
      'page',
    );
    await waitFor(() => expect(document.title).toContain('Merge suggestions'));
  });
});
