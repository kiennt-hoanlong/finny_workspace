import { EPermissionAction } from '@finny/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {
  fin03Cells,
  inactiveDuplicateSuggestionFixture,
  partnerImportPendingRowPageFixture,
  renderWithProviders,
  signInWith,
} from '@/test-utils';

import { PartnerImportPendingCard } from './partner-import-pending-card';

describe('PartnerImportPendingCard', () => {
  it('holds the partners still while a choice for the row is on its way', async () => {
    const [pending] = partnerImportPendingRowPageFixture.items;
    if (!pending) throw new Error('The fixtures hold a pending row');
    const row = {
      ...pending,
      suggestions: [...pending.suggestions, inactiveDuplicateSuggestionFixture],
    };
    signInWith(fin03Cells(EPermissionAction.Create));
    renderWithProviders(<PartnerImportPendingCard isResolving resolve={vi.fn()} row={row} />);

    const radios = await screen.findAllByRole('radio');
    expect(radios.length).toBeGreaterThan(1);
    radios.forEach((radio) => {
      expect(radio).toBeDisabled();
    });
    // Another partner picked now would be the one a QT-22 g or d question names, not the one sent.
    const other = radios.find((radio) => !(radio as HTMLInputElement).checked);
    if (!other) throw new Error('The row has a partner that is not picked');
    await userEvent.click(other);
    expect(other).not.toBeChecked();
    // Nor does a click on the line of that partner in the list.
    const otherLine = within(screen.getByRole('table'))
      .getAllByRole('row')
      .find((line) => line.getAttribute('aria-selected') === 'false');
    if (!otherLine) throw new Error('The list has a partner that is not picked');
    await userEvent.click(
      within(otherLine).getByText(inactiveDuplicateSuggestionFixture.partner.code),
    );
    expect(otherLine).toHaveAttribute('aria-selected', 'false');
  });
});
