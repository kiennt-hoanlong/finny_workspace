import {
  composePermissionCode,
  EAuditModule,
  EPartnerImportStatus,
  EPermissionAction,
  PARTNER_IMPORT_MAX_ROWS,
} from '@finny/shared';
import { act, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { authKeys } from '@/features/auth';
import {
  partnerImportFixture,
  partnerImportPageFixture,
  partnerImportPendingRowPageFixture,
  renderWithProviders,
  server,
  sessionUserFixture,
} from '@/test-utils';

import { PARTNER_IMPORT_POLL_MS } from '../queries';
import { PartnerImportLabel } from './partner-import-label';

const CREATE_PERMISSIONS = [EPermissionAction.View, EPermissionAction.Create].map((action) =>
  composePermissionCode(EAuditModule.Fin03, action),
);

const beSignedIn = (permissions: string[]): void => {
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...sessionUserFixture, permissions }),
    ),
  );
};

/** Answers the count of rows awaiting a choice with `total`, and counts how often it is asked. */
const answerPendingTotal = (total: number): { calls: number } => {
  const asked = { calls: 0 };
  server.use(
    http.get('*/partner-import-rows/pending', () => {
      asked.calls += 1;
      return HttpResponse.json({
        ...partnerImportPendingRowPageFixture,
        meta: { page: 1, limit: 1, total, totalPages: total },
      });
    }),
  );
  return asked;
};

describe('PartnerImportLabel', () => {
  it('counts the rows awaiting a choice for a user who may create partners (UC 4.6, step 7)', async () => {
    beSignedIn(CREATE_PERMISSIONS);
    answerPendingTotal(2);
    renderWithProviders(<PartnerImportLabel />);

    expect(await screen.findByText('Import from Excel (2 rows awaiting a choice)')).toBeVisible();
  });

  it('says one row, and writes a large count as the pages write numbers', async () => {
    beSignedIn(CREATE_PERMISSIONS);
    answerPendingTotal(1);
    const { unmount } = renderWithProviders(<PartnerImportLabel />, { locale: 'en' });
    expect(await screen.findByText('Import from Excel (1 row awaiting a choice)')).toBeVisible();
    unmount();

    answerPendingTotal(PARTNER_IMPORT_MAX_ROWS);
    renderWithProviders(<PartnerImportLabel />, { locale: 'vi' });
    expect(await screen.findByText('Nhập từ Excel (5.000 dòng chờ chọn)')).toBeVisible();
  });

  it('keeps the plain text when no row waits', async () => {
    beSignedIn(CREATE_PERMISSIONS);
    const asked = answerPendingTotal(0);
    renderWithProviders(<PartnerImportLabel />);

    await waitFor(() => expect(asked.calls).toBe(1));
    expect(screen.getByText('Import from Excel')).toBeVisible();
  });

  it('does not read the count for a user who may not create partners', async () => {
    const asked = answerPendingTotal(2);
    const { queryClient } = renderWithProviders(<PartnerImportLabel />);

    await waitFor(() =>
      expect(queryClient.getQueryState(authKeys.session)?.status).toBe('success'),
    );
    expect(screen.getByText('Import from Excel')).toBeVisible();
    expect(asked.calls).toBe(0);
  });

  describe('after the user left an import running', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    it('reads the count again once the import stops, for the rows it left waiting', async () => {
      beSignedIn(CREATE_PERMISSIONS);
      let listReads = 0;
      server.use(
        http.get('*/partner-imports', () => {
          listReads += 1;
          const status =
            listReads === 1 ? EPartnerImportStatus.Processing : EPartnerImportStatus.Completed;
          return HttpResponse.json({
            ...partnerImportPageFixture,
            items: [{ ...partnerImportFixture, status }],
          });
        }),
        http.get('*/partner-import-rows/pending', () =>
          HttpResponse.json({
            ...partnerImportPendingRowPageFixture,
            meta: { page: 1, limit: 1, total: listReads > 1 ? 1 : 0, totalPages: 1 },
          }),
        ),
      );
      vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
      const { queryClient } = renderWithProviders(<PartnerImportLabel />);
      // Nothing on the page changes until the poll: wait on the reads, moving the fake clock along.
      await vi.waitFor(() => {
        expect(listReads === 1 && queryClient.isFetching() === 0).toBe(true);
      });
      expect(screen.getByText('Import from Excel')).toBeVisible();

      act(() => {
        vi.advanceTimersByTime(PARTNER_IMPORT_POLL_MS);
      });

      expect(await screen.findByText('Import from Excel (1 row awaiting a choice)')).toBeVisible();
    });
  });
});
