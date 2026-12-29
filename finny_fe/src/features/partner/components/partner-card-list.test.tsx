import { EPartnerSearchMatchField } from '@finny/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { partnerFixture, partnerPageFixture, renderWithProviders } from '@/test-utils';

import { PartnerCardList } from './partner-card-list';

describe('PartnerCardList', () => {
  it('shows each partner as code and name over its tax code, roles and phone', () => {
    renderWithProviders(
      <PartnerCardList isMergedList={false} partners={partnerPageFixture.items} />,
    );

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

  it('shows why the search found a partner under its summary (UC 4.1 bước 3)', () => {
    renderWithProviders(
      <PartnerCardList
        isMergedList={false}
        partners={[
          {
            ...partnerFixture,
            searchMatches: [
              {
                field: EPartnerSearchMatchField.BankAccount,
                value: '*********7890',
                bankName: 'Vietcombank',
              },
            ],
          },
        ]}
      />,
    );

    const item = within(screen.getByRole('listitem'));
    expect(item.getByText('Tax code 0101234567 · Supplier').nextElementSibling).toHaveTextContent(
      /^Matches account number \*{9}7890 at Vietcombank$/,
    );
  });

  it.each([
    { list: 'the merged partners', isMergedList: true, kept: ['Partner kept: DT00125 Minh An'] },
    { list: 'any other partners', isMergedList: false, kept: [] },
  ])('names the partner kept in a list of $list: $kept (UC 4.1 4a)', ({ isMergedList, kept }) => {
    const mergedInto = { id: 'pt-125', code: 'DT00125', name: 'Minh An' };
    renderWithProviders(
      <PartnerCardList
        isMergedList={isMergedList}
        partners={[{ ...partnerFixture, mergedInto, searchMatches: [] }]}
      />,
    );

    expect(screen.queryAllByText(/DT00125/).map(({ textContent }) => textContent)).toEqual(kept);
  });

  it('opens the partner', async () => {
    const { router } = renderWithProviders(
      <PartnerCardList
        isMergedList={false}
        partners={[{ ...partnerFixture, searchMatches: [] }]}
      />,
    );

    await userEvent.click(screen.getByRole('link'));

    expect(router.state.location.pathname).toBe(`/catalogs/partners/${partnerFixture.id}`);
  });
});
