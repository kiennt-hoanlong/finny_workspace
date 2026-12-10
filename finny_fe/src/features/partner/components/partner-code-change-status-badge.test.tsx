import { EPartnerCodeChangeStatus } from '@finny/shared';
import { screen } from '@testing-library/react';

import { renderWithProviders } from '@/test-utils';

import { PartnerCodeChangeStatusBadge } from './partner-code-change-status-badge';

describe('PartnerCodeChangeStatusBadge', () => {
  it.each([
    [EPartnerCodeChangeStatus.Pending, 'Chờ duyệt'],
    [EPartnerCodeChangeStatus.Approved, 'Đã duyệt'],
    [EPartnerCodeChangeStatus.Rejected, 'Bị từ chối'],
    [EPartnerCodeChangeStatus.Withdrawn, 'Đã rút'],
  ])('names a %s request "%s"', (status, label) => {
    renderWithProviders(<PartnerCodeChangeStatusBadge status={status} />, { locale: 'vi' });

    expect(screen.getByText(label)).toBeInTheDocument();
  });

  it('gives each status its own look', () => {
    const looks = Object.values(EPartnerCodeChangeStatus).map((status) => {
      const { unmount } = renderWithProviders(<PartnerCodeChangeStatusBadge status={status} />);
      const look = screen.getByText(/\S/).className;
      unmount();
      return look;
    });

    expect([looks.length, new Set(looks).size]).toEqual([4, 4]);
  });
});
