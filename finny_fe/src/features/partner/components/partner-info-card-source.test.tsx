import { screen, within } from '@testing-library/react';

import { quickCreatePartnerFixture, renderWithProviders } from '@/test-utils';

import { PartnerInfoCard } from './partner-info-card';

describe('PartnerInfoCard: the "Tạo nhanh" source (P0-T25, item 10)', () => {
  it('tells a partner made from the partner picker of a voucher (UC 4.4)', () => {
    renderWithProviders(<PartnerInfoCard partner={quickCreatePartnerFixture} />);

    const card = screen.getByRole('region', { name: 'General information' });
    expect(within(card).getByText('Source: Quick create')).toBeInTheDocument();
  });

  it('says it in the words of the directory in Vietnamese', () => {
    renderWithProviders(<PartnerInfoCard partner={quickCreatePartnerFixture} />, { locale: 'vi' });

    const card = screen.getByRole('region', { name: 'Thông tin chung' });
    expect(within(card).getByText('Nguồn tạo: Tạo nhanh')).toBeInTheDocument();
  });
});
