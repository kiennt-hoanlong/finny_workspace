import { EJournalEntryStatus } from '@finny/shared';
import { screen } from '@testing-library/react';

import { renderWithProviders } from '@/test-utils';

import { EntryStatusBadge } from './entry-status-badge';

describe('EntryStatusBadge', () => {
  it.each([
    [EJournalEntryStatus.Draft, 'Nháp'],
    [EJournalEntryStatus.Posted, 'Đã ghi sổ'],
    [EJournalEntryStatus.Reversed, 'Đã bị đảo'],
    [EJournalEntryStatus.Cancelled, 'Đã hủy'],
  ])('names %s as the books do', (status, label) => {
    renderWithProviders(<EntryStatusBadge status={status} />, { locale: 'vi' });

    expect(screen.getByText(label)).toBeInTheDocument();
  });
});
