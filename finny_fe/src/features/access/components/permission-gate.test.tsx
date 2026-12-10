import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { renderWithProviders, server, sessionUserFixture } from '@/test-utils';

import { PermissionGate } from './permission-gate';

const { Fin03 } = EAuditModule;
const { View, Create } = EPermissionAction;

const renderGate = (permissions: string[]): unknown[] => {
  const checks: unknown[] = [];
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...sessionUserFixture, permissions }),
    ),
    http.post('*/api/backend/access/screen-checks', async ({ request }) => {
      checks.push(await request.json());
      return HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 });
    }),
  );
  renderWithProviders(
    <PermissionGate action={Create} fallback={<p>refused</p>} module={Fin03}>
      <p>partner form</p>
    </PermissionGate>,
    { locale: 'vi', route: '/partners/new' },
  );
  return checks;
};

describe('PermissionGate', () => {
  it('opens the page to a user who holds the cell, and tells the server nothing', async () => {
    const checks = renderGate([
      composePermissionCode(Fin03, View),
      composePermissionCode(Fin03, Create),
    ]);

    expect(await screen.findByText('partner form')).toBeInTheDocument();
    expect(screen.queryByText('refused')).not.toBeInTheDocument();
    expect(checks).toEqual([]);
  });

  it('shows the fallback in its place, and has the server log it once (FIN-01 NFR 11)', async () => {
    const checks = renderGate([composePermissionCode(Fin03, View)]);

    expect(await screen.findByText('refused')).toBeInTheDocument();
    await waitFor(() => {
      expect(checks).toEqual([{ module: Fin03, action: Create, path: '/partners/new' }]);
    });
    expect(screen.queryByText('partner form')).not.toBeInTheDocument();
  });
});
