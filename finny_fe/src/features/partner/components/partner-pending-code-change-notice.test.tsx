import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { partnerCodeChangeFixture, renderWithProviders, server } from '@/test-utils';

import { PartnerPendingCodeChangeNotice } from './partner-pending-code-change-notice';

describe('PartnerPendingCodeChangeNotice', () => {
  it('says that a request waits, in the words of UC 4.10 3c, and leads to it', async () => {
    const partnerIds: unknown[] = [];
    server.use(
      http.get('*/partners/:id/code-changes/pending', ({ params }) => {
        partnerIds.push(params.id);
        return HttpResponse.json(partnerCodeChangeFixture);
      }),
    );
    renderWithProviders(<PartnerPendingCodeChangeNotice partnerId="pt-126" />, { locale: 'vi' });

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Có yêu cầu đổi mã DT00126 thành DT00200 đang chờ duyệt',
    );
    expect(screen.getByRole('link', { name: 'Xem yêu cầu' })).toHaveAttribute(
      'href',
      '/catalogs/partners/code-changes/pcc-1',
    );
    expect(partnerIds).toEqual(['pt-126']);
  });

  it('shows nothing for a partner with no request waiting', async () => {
    let answered = false;
    server.use(
      http.get('*/partners/:id/code-changes/pending', () => {
        answered = true;
        return HttpResponse.json(null);
      }),
    );
    renderWithProviders(<PartnerPendingCodeChangeNotice partnerId="pt-1" />, { locale: 'vi' });

    await waitFor(() => expect(answered).toBe(true));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
