import { EPartnerKind, EPartnerSource, EPartnerStatus, EPermissionAction } from '@finny/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';

import { RequireAuth } from '@/features/auth';
import {
  fin03Cells,
  partnerFixture,
  renderWithProviders,
  signInWith,
  stubViewportWidth,
} from '@/test-utils';

import { PartnerDetailHeader } from './partner-detail-header';
import { PartnerInfoCard } from './partner-info-card';
import { PartnerMergedNotice } from './partner-merged-notice';

import type { IPartner } from '@finny/shared';

import type { TPartnerDetailAction } from '../types';

const mergedPartner: IPartner = {
  ...partnerFixture,
  status: EPartnerStatus.Merged,
  mergedInto: { id: 'pt-9', code: 'NCC0009', name: 'An Phat Group' },
};

/** The value shown under `label` in the "General information" card. */
const getValueOf = (label: string): string | null =>
  within(screen.getByRole('region', { name: 'General information' })).getByText(label)
    .nextElementSibling?.textContent ?? null;

/** Two actions as the screens that own them would add them: one folds first, one stays longer. */
const makeOtherActions = () => {
  const changeCode = vi.fn();
  const remove = vi.fn();
  const actions: TPartnerDetailAction[] = [
    { id: 'change-code', label: 'Change code', buttonFrom: 'desktop', onSelect: changeCode },
    { id: 'delete', label: 'Delete', buttonFrom: 'tablet', isDestructive: true, onSelect: remove },
  ];
  return { actions, changeCode, remove };
};

/** "Đổi mã" while a code change waits (UC 4.10, 3c), and an action that leads elsewhere. */
const makeDisabledActions = () => {
  const changeCode = vi.fn();
  const actions: TPartnerDetailAction[] = [
    {
      id: 'change-code',
      label: 'Change code',
      buttonFrom: 'desktop',
      isDisabled: true,
      onSelect: changeCode,
    },
    {
      id: 'suggest-merge',
      label: 'Suggest merge',
      buttonFrom: 'desktop',
      isDisabled: true,
      to: '/catalogs/partners/merge-suggestions',
    },
  ];
  return { actions, changeCode };
};

const getMenuItemNames = (): (string | null)[] =>
  screen.getAllByRole('menuitem').map((item) => item.textContent);

/**
 * The header as the partner page shows it: under `RequireAuth`, so the cells of the user are read
 * before it shows.
 */
const renderHeader = async (
  partner: IPartner = partnerFixture,
  actions?: TPartnerDetailAction[],
) => {
  const view = renderWithProviders(
    <Routes>
      <Route element={<RequireAuth />}>
        <Route element={<PartnerDetailHeader actions={actions} partner={partner} />} path="*" />
      </Route>
    </Routes>,
  );
  await screen.findByRole('heading', { level: 1 });
  return view;
};

describe('PartnerDetailHeader', () => {
  beforeEach(() => {
    signInWith(fin03Cells(EPermissionAction.Update));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('titles the page with the code and the name, and shows the status', async () => {
    await renderHeader();

    expect(
      screen.getByRole('heading', { level: 1, name: 'NCC0001 An Phat Paper Co., Ltd' }),
    ).toBeInTheDocument();
    expect(screen.getByText('In use')).toBeInTheDocument();
  });

  it('leads to the edit screen from a button on a desktop (P0-T06-S3)', async () => {
    stubViewportWidth(1440);
    await renderHeader();

    expect(screen.getByRole('link', { name: 'Edit' })).toHaveAttribute(
      'href',
      '/catalogs/partners/pt-1/edit',
    );
    expect(screen.queryByRole('button', { name: 'More actions' })).not.toBeInTheDocument();
  });

  it('leads to the edit screen from the "…" menu below a desktop (P0-T06-S3)', async () => {
    stubViewportWidth(1024);
    const { router } = await renderHeader();

    expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'More actions' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));

    expect(router.state.location.pathname).toBe('/catalogs/partners/pt-1/edit');
  });

  it.each([1440, 1024])(
    'offers no "Edit" to a user without the Update cell, at %ipx (QT-19 d)',
    async (width) => {
      signInWith(fin03Cells());
      stubViewportWidth(width);
      await renderHeader();

      expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'More actions' })).not.toBeInTheDocument();
    },
  );

  it('offers no action for a merged partner', async () => {
    stubViewportWidth(1440);
    const { actions } = makeOtherActions();
    await renderHeader(mergedPartner, actions);

    expect(screen.getByText('Merged')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'More actions' })).not.toBeInTheDocument();
  });

  describe('with the actions of other screens (P0-T21.3)', () => {
    it('shows each one as a button on a desktop', async () => {
      stubViewportWidth(1440);
      const { actions, changeCode } = makeOtherActions();
      await renderHeader(partnerFixture, actions);

      expect(screen.getByRole('link', { name: 'Edit' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'More actions' })).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Change code' }));

      expect(changeCode).toHaveBeenCalledTimes(1);
    });

    it('keeps a tablet action as a button and folds the others into "…" on a tablet', async () => {
      stubViewportWidth(1024);
      const { actions, changeCode } = makeOtherActions();
      await renderHeader(partnerFixture, actions);

      expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Change code' })).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'More actions' }));
      expect(getMenuItemNames()).toEqual(['Edit', 'Change code']);
      await userEvent.click(screen.getByRole('menuitem', { name: 'Change code' }));

      expect(changeCode).toHaveBeenCalledTimes(1);
    });

    it('folds every action into "…" on a phone, in the order given', async () => {
      stubViewportWidth(375);
      const { actions, remove } = makeOtherActions();
      await renderHeader(partnerFixture, actions);

      expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'More actions' }));
      expect(getMenuItemNames()).toEqual(['Edit', 'Change code', 'Delete']);
      await userEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));

      expect(remove).toHaveBeenCalledTimes(1);
    });

    it('shows a disabled action as a disabled button on a desktop, even one with a link', async () => {
      stubViewportWidth(1440);
      const { actions, changeCode } = makeDisabledActions();
      const { router } = await renderHeader(partnerFixture, actions);

      expect(screen.getByRole('link', { name: 'Edit' })).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Suggest merge' })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Suggest merge' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Change code' })).toBeDisabled();
      await userEvent.click(screen.getByRole('button', { name: 'Change code' }));
      await userEvent.click(screen.getByRole('button', { name: 'Suggest merge' }));

      expect(changeCode).not.toHaveBeenCalled();
      expect(router.state.location.pathname).toBe('/');
    });

    it('greys out a disabled action in "…" and runs nothing from it', async () => {
      stubViewportWidth(375);
      const { actions, changeCode } = makeDisabledActions();
      const { router } = await renderHeader(partnerFixture, actions);

      await userEvent.click(screen.getByRole('button', { name: 'More actions' }));
      expect(screen.getByRole('menuitem', { name: 'Edit' })).toBeEnabled();
      expect(screen.getByRole('menuitem', { name: 'Change code' })).toBeDisabled();
      expect(screen.getByRole('menuitem', { name: 'Suggest merge' })).toBeDisabled();
      await userEvent.click(screen.getByRole('menuitem', { name: 'Change code' }));
      await userEvent.click(screen.getByRole('menuitem', { name: 'Suggest merge' }));

      expect(changeCode).not.toHaveBeenCalled();
      expect(router.state.location.pathname).toBe('/');
    });
  });
});

describe('PartnerInfoCard', () => {
  it('shows what the partner has, in the order of the design (P0-T06-S3, P0-T21-S4)', () => {
    const partner: IPartner = {
      ...partnerFixture,
      shortName: 'An Phat',
      isCustomer: true,
      address: '12 Lang Ha, Dong Da, Ha Noi',
      phone: '0243 123 4567',
      email: 'ketoan@anphat.test',
      contactName: 'Nguyen Thi Lan',
      payableCreditDays: 45,
      aliases: ['An Phat Group', 'Giay An Phat'],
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
      'Short name',
      'Partner type',
      'Tax code',
      'Roles',
      'Group company',
      'Address',
      'Email',
      'Phone',
      'Contact person',
      'Default credit days',
      'Other names',
    ]);
    expect(getValueOf('Partner code')).toBe('NCC0001');
    expect(getValueOf('Partner name')).toBe('An Phat Paper Co., Ltd');
    expect(getValueOf('Short name')).toBe('An Phat');
    expect(getValueOf('Partner type')).toBe('Organization');
    expect(getValueOf('Tax code')).toBe('0101234567');
    expect(getValueOf('Roles')).toBe('Customer, Supplier');
    expect(getValueOf('Group company')).toBe('No');
    expect(getValueOf('Address')).toBe('12 Lang Ha, Dong Da, Ha Noi');
    expect(getValueOf('Email')).toBe('ketoan@anphat.test');
    expect(getValueOf('Phone')).toBe('0243 123 4567');
    expect(getValueOf('Contact person')).toBe('Nguyen Thi Lan');
    // UC 4.3: "Phải thu: trống · Phải trả: 45".
    expect(getValueOf('Default credit days')).toBe('Receivable: none · Payable: 45');
    expect(getValueOf('Other names')).toBe('An Phat Group, Giay An Phat');
  });

  it('tells in its header how the partner came into the directory (P0-T21-S4)', () => {
    const { unmount } = renderWithProviders(<PartnerInfoCard partner={partnerFixture} />);

    expect(screen.getByText('Source: Manual entry')).toBeInTheDocument();
    unmount();

    renderWithProviders(
      <PartnerInfoCard partner={{ ...partnerFixture, source: EPartnerSource.Excel }} />,
    );
    expect(screen.getByText('Source: Excel import')).toBeInTheDocument();
  });

  it('says "None" where the partner has nothing', () => {
    const partner: IPartner = {
      ...partnerFixture,
      kind: EPartnerKind.Individual,
      isSupplier: false,
      taxCode: null,
    };
    renderWithProviders(<PartnerInfoCard partner={partner} />);

    expect(getValueOf('Short name')).toBe('None');
    expect(getValueOf('Partner type')).toBe('Individual');
    expect(getValueOf('Tax code')).toBe('None');
    expect(getValueOf('Roles')).toBe('None');
    expect(getValueOf('Address')).toBe('None');
    expect(getValueOf('Email')).toBe('None');
    expect(getValueOf('Phone')).toBe('None');
    expect(getValueOf('Contact person')).toBe('None');
    expect(getValueOf('Default credit days')).toBe('Receivable: none · Payable: none');
    expect(getValueOf('Other names')).toBe('None');
  });

  it('tells a term of 0 days from no term (table 4.2)', () => {
    renderWithProviders(
      <PartnerInfoCard
        partner={{ ...partnerFixture, receivableCreditDays: 0, payableCreditDays: null }}
      />,
    );

    expect(getValueOf('Default credit days')).toBe('Receivable: 0 · Payable: none');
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

    expect(
      screen.getByText('This partner was merged into NCC0009 An Phat Group'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open NCC0009 An Phat Group' })).toHaveAttribute(
      'href',
      '/catalogs/partners/pt-9',
    );
  });

  it('says it in the words of UC 4.3 1a', () => {
    renderWithProviders(
      <PartnerMergedNotice
        mergedInto={{ id: 'pt-125', code: 'DT00125', name: 'Công ty TNHH Vật tư Minh An' }}
      />,
      { locale: 'vi' },
    );

    expect(
      screen.getByText('Đối tác này đã gộp vào DT00125 Công ty TNHH Vật tư Minh An'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Mở DT00125 Công ty TNHH Vật tư Minh An' }),
    ).toHaveAttribute('href', '/catalogs/partners/pt-125');
  });
});
