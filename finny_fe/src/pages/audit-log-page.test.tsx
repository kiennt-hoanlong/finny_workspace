import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { resetAuditExportRun } from '@/features/audit-export';
import { renderWithProviders, server, signInWith } from '@/test-utils';

import { AuditLogPage } from './audit-log-page';

/** The backend of the page with an empty list; keeps what the count of an export was asked. */
const answerPage = () => {
  const counts: URLSearchParams[] = [];
  server.use(
    http.get('*/api/backend/audit-logs/filter-options', () =>
      HttpResponse.json({ success: true, data: { companies: [], actors: [], objectTypes: [] } }),
    ),
    http.get('*/api/backend/audit-logs/export/count', ({ request }) => {
      counts.push(new URL(request.url).searchParams);
      return HttpResponse.json({ count: 8, upToSeq: 10245 });
    }),
    http.get('*/api/backend/audit-logs', () =>
      HttpResponse.json({
        success: true,
        data: [],
        meta: { page: 1, limit: 50, total: 0, totalPages: 0 },
      }),
    ),
  );
  return counts;
};

const renderPage = (permissions: Parameters<typeof signInWith>[0]) => {
  signInWith(permissions);
  return renderWithProviders(<AuditLogPage />, {
    locale: 'vi',
    route: '/admin/audit-logs',
    searchParams: '?from=2027-01-06&to=2027-01-12&module=FIN-13&page=2',
    hasUrlMemory: true,
  });
};

describe('AuditLogPage: "Xuất Excel" (FIN-21 UC-04)', () => {
  beforeEach(() => {
    resetAuditExportRun();
  });

  it('counts under the filters the list is under, without its page', async () => {
    const counts = answerPage();
    renderPage(['FIN-21.view', 'FIN-21.export']);

    await userEvent.click(await screen.findByRole('button', { name: 'Xuất Excel' }));
    await screen.findByRole('dialog');

    expect(Object.fromEntries(counts[0] ?? [])).toEqual({
      from: '2027-01-06',
      to: '2027-01-12',
      module: 'FIN-13',
    });
  });

  it('has no "Xuất Excel" for a reader of the log without the Export cell (A1)', async () => {
    answerPage();
    renderPage(['FIN-21.view']);

    expect(await screen.findByRole('heading', { name: 'Nhật ký truy cập' })).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Xuất Excel' })).not.toBeInTheDocument();
    });
  });
});
