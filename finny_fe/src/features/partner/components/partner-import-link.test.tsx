import { EPermissionAction } from '@finny/shared';
import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import {
  fin03Cells,
  partnerImportPendingRowPageFixture,
  renderWithProviders,
  server,
  signInWith,
} from '@/test-utils';

import { PartnerImportLink } from './partner-import-link';

describe('PartnerImportLink', () => {
  it.each([
    {
      total: 2,
      name: 'Import from Excel (2 rows awaiting a choice)',
      href: '/catalogs/partners/import?tab=pending',
    },
    { total: 0, name: 'Import from Excel', href: '/catalogs/partners/import' },
  ])(
    'opens the rows awaiting a choice while there are some, else the imports: $total (UC 4.6, sync step 7)',
    async ({ total, name, href }) => {
      signInWith(fin03Cells(EPermissionAction.Create));
      let reads = 0;
      server.use(
        http.get('*/partner-import-rows/pending', () => {
          reads += 1;
          return HttpResponse.json({
            ...partnerImportPendingRowPageFixture,
            meta: { page: 1, limit: 1, total, totalPages: total },
          });
        }),
      );
      const { queryClient } = renderWithProviders(<PartnerImportLink />);
      await waitFor(() => expect(reads > 0 && queryClient.isFetching() === 0).toBe(true));

      expect(await screen.findByRole('link', { name })).toHaveAttribute('href', href);
    },
  );
});
