import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { ledgerIntegrityIncidentFixture, renderWithProviders, server } from '@/test-utils';

import { useLedgerIntegrityQuery } from '../hooks';
import { LedgerIncidentBanner } from './ledger-incident-banner';

import type { ILedgerIntegrity } from '@finny/shared';

const answerWith = (integrity: ILedgerIntegrity): void => {
  server.use(http.get('*/ledger/integrity', () => HttpResponse.json(integrity)));
};

/** Says when the check has been read, for the cases where the banner itself shows nothing. */
const IntegrityProbe = () => <p>{`check ${useLedgerIntegrityQuery().status}`}</p>;

const renderBanner = () =>
  renderWithProviders(
    <>
      <LedgerIncidentBanner />
      <IntegrityProbe />
    </>,
    { locale: 'vi' },
  );

describe('LedgerIncidentBanner', () => {
  it('says which period an open incident is of (UC 4.7, 2b)', async () => {
    answerWith(ledgerIntegrityIncidentFixture);
    renderBanner();

    const banner = await screen.findByRole('alert');
    expect(banner).toHaveTextContent(
      'Sổ của Hoàn Long đang có sự cố sửa dữ liệu ở kỳ 10/2027, số liệu có thể đã bị sửa ngoài Finny',
    );
    expect(banner).toHaveTextContent('Kế toán trưởng xem sự cố ở Quản trị › Sự cố sửa dữ liệu.');
  });

  it('names each period once, oldest first, when the incidents are of several', async () => {
    const [incident] = ledgerIntegrityIncidentFixture.openIncidents;
    if (!incident) throw new Error('the fixture holds an incident');
    const december = { id: 'ap-2027-12', startDate: '2027-12-01', endDate: '2027-12-31' };
    answerWith({
      ...ledgerIntegrityIncidentFixture,
      openIncidents: [
        { ...incident, id: 'inc-3', period: december },
        incident,
        { ...incident, id: 'inc-2' },
      ],
    });
    renderBanner();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Sổ của Hoàn Long đang có sự cố sửa dữ liệu ở các kỳ 10/2027, 12/2027, số liệu có thể đã bị sửa ngoài Finny',
    );
  });

  it('shows nothing while the books are sound', async () => {
    renderBanner();

    expect(await screen.findByText('check success')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows nothing when the check cannot be read', async () => {
    server.use(http.get('*/ledger/integrity', () => HttpResponse.json({}, { status: 500 })));
    renderBanner();

    expect(await screen.findByText('check error')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
