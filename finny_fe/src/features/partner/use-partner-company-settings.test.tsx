import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import {
  partnerCompanySettingFixture,
  partnerFixture,
  renderWithProviders,
  server,
} from '@/test-utils';

import {
  usePartnerCompanySettingsQuery,
  useUpdatePartnerCompanySettingMutation,
} from './use-partner-company-settings';

const partnerId = partnerFixture.id;
const companyId = partnerCompanySettingFixture.company.id;

const SaveProbe = () => {
  const settings = usePartnerCompanySettingsQuery(partnerId);
  const save = useUpdatePartnerCompanySettingMutation(vi.fn());
  const onClick = () =>
    save.mutate({ partnerId, companyId, input: { receivableAccountCode: '1311' } });
  return (
    <>
      <p>{settings.isSuccess ? `rows ${settings.data.length}` : ''}</p>
      <button onClick={onClick} type="button">
        save
      </button>
      <p role="alert">{save.isError ? 'failed' : ''}</p>
    </>
  );
};

describe('useUpdatePartnerCompanySettingMutation', () => {
  it.each([
    ['it is saved', 200],
    ['the save fails', 409],
  ])('reads the rows again when %s', async (_case, status) => {
    let reads = 0;
    server.use(
      http.get('*/partners/:id/company-settings', () => {
        reads += 1;
        return HttpResponse.json([partnerCompanySettingFixture]);
      }),
      http.put('*/partners/:id/company-settings/:companyId', () =>
        status === 200
          ? HttpResponse.json(partnerCompanySettingFixture)
          : HttpResponse.json({ code: 'PARTNER_MERGED' }, { status }),
      ),
    );
    renderWithProviders(<SaveProbe />);
    await screen.findByText('rows 1');

    fireEvent.click(screen.getByRole('button', { name: 'save' }));

    await waitFor(() => {
      expect(reads).toBe(2);
    });
  });
});
