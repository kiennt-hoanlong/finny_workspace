import { EPartnerKind, EPartnerStatus } from '@finny/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { partnerFixture, renderWithProviders } from '@/test-utils';

import { PartnerDetailHeader } from './partner-detail-header';
import { PartnerInfoCard } from './partner-info-card';
import { PartnerMergedNotice } from './partner-merged-notice';

import type { IPartner } from '@finny/shared';

const mergedPartner: IPartner = {
  ...partnerFixture,
  status: EPartnerStatus.Merged,
  mergedInto: { id: 'pt-9', code: 'NCC0009', name: 'An Phat Group' },
};

/** The value shown under `label` in the "General information" card. */
const getValueOf = (label: string): string | null =>
  within(screen.getByRole('region', { name: 'General information' })).getByText(label)
    .nextElementSibling?.textContent ?? null;

describe('PartnerDetailHeader', () => {
  it('titles the page with the code and the name, and shows the status', () => {
    renderWithProviders(<PartnerDetailHeader partner={partnerFixture} />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'NCC0001 An Phat Paper Co., Ltd' }),
    ).toBeInTheDocument();
    expect(screen.getByText('In use')).toBeInTheDocument();
  });

  it('leads to the edit screen from the button and from the "…" menu (P0-T06-S3)', async () => {
    const { router } = renderWithProviders(<PartnerDetailHeader partner={partnerFixture} />);

    expect(screen.getByRole('link', { name: 'Edit' })).toHaveAttribute(
      'href',
      '/catalogs/partners/pt-1/edit',
    );
    await userEvent.click(screen.getByRole('button', { name: 'More actions' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));

    expect(router.state.location.pathname).toBe('/catalogs/partners/pt-1/edit');
  });

  it('offers no edit for a merged partner', () => {
    renderWithProviders(<PartnerDetailHeader partner={mergedPartner} />);

    expect(screen.getByText('Merged')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'More actions' })).not.toBeInTheDocument();
  });
});

describe('PartnerInfoCard', () => {
  it('shows what the partner has, in the order of the design (P0-T06-S3)', () => {
    const partner: IPartner = {
      ...partnerFixture,
      isCustomer: true,
      address: '12 Lang Ha, Dong Da, Ha Noi',
      phone: '0243 123 4567',
      email: 'ketoan@anphat.test',
    };
    renderWithProviders(<PartnerInfoCard partner={partner} />);

    const card = screen.getByRole('region', { name: 'General information' });
    expect(
      within(card)
        .getAllByRole('term')
        .map((term) => term.textContent),
    ).toEqual([
      'Partner code',
      'Partner name',
      'Partner type',
      'Tax code',
      'Roles',
      'Group company',
      'Address',
      'Email',
      'Phone',
    ]);
    expect(getValueOf('Partner code')).toBe('NCC0001');
    expect(getValueOf('Partner name')).toBe('An Phat Paper Co., Ltd');
    expect(getValueOf('Partner type')).toBe('Organization');
    expect(getValueOf('Tax code')).toBe('0101234567');
    expect(getValueOf('Roles')).toBe('Customer, Supplier');
    expect(getValueOf('Group company')).toBe('No');
    expect(getValueOf('Address')).toBe('12 Lang Ha, Dong Da, Ha Noi');
    expect(getValueOf('Email')).toBe('ketoan@anphat.test');
    expect(getValueOf('Phone')).toBe('0243 123 4567');
  });

  it('says "None" where the partner has nothing', () => {
    const partner: IPartner = {
      ...partnerFixture,
      kind: EPartnerKind.Individual,
      isSupplier: false,
      taxCode: null,
    };
    renderWithProviders(<PartnerInfoCard partner={partner} />);

    expect(getValueOf('Partner type')).toBe('Individual');
    expect(getValueOf('Tax code')).toBe('None');
    expect(getValueOf('Roles')).toBe('None');
    expect(getValueOf('Address')).toBe('None');
    expect(getValueOf('Email')).toBe('None');
    expect(getValueOf('Phone')).toBe('None');
  });

  it('names the company of the group a partner stands for', () => {
    const partner: IPartner = {
      ...partnerFixture,
      internalCompany: { id: 'co-2', code: 'MD', name: 'Mindra' },
    };
    renderWithProviders(<PartnerInfoCard partner={partner} />);

    expect(getValueOf('Group company')).toBe('Mindra');
  });
});

describe('PartnerMergedNotice', () => {
  it('leads to the partner that was kept', () => {
    renderWithProviders(
      <PartnerMergedNotice mergedInto={{ id: 'pt-9', code: 'NCC0009', name: 'An Phat Group' }} />,
    );

    expect(screen.getByText('This partner was merged into another one')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open NCC0009 An Phat Group' })).toHaveAttribute(
      'href',
      '/catalogs/partners/pt-9',
    );
  });
});
