import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { authKeys } from '@/features/auth';
import {
  partnerCodeChangeAtChiefAccountantFixture,
  pendingApprovalFixture,
  renderWithProviders,
  server,
  sessionUserFixture,
} from '@/test-utils';

import { usePendingApprovalCount } from './use-pending-approvals';

const PAYROLL_API = '*/api/backend/payroll-requests/pending-for-me';
const CODE_CHANGE_API = '*/api/backend/partner-code-changes/waiting-for-me';
const STATUS_API = '*/api/backend/me/approver-status';

const ApprovalCount = () => <output>{String(usePendingApprovalCount())}</output>;

const renderCount = () => renderWithProviders(<ApprovalCount />);

beforeEach(() => {
  server.use(
    http.get(PAYROLL_API, () => HttpResponse.json([pendingApprovalFixture])),
    http.get(CODE_CHANGE_API, () => HttpResponse.json([partnerCodeChangeAtChiefAccountantFixture])),
  );
});

describe('usePendingApprovalCount', () => {
  it('is null until both kinds are read, then counts them all (E10)', async () => {
    renderCount();

    expect(screen.getByRole('status')).toHaveTextContent('null');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('2'));
  });

  it.each([
    ['payroll requests', PAYROLL_API, 500],
    ['code changes', CODE_CHANGE_API, 500],
    ['code changes, refused', CODE_CHANGE_API, 403],
  ])('stays null when one kind is not read: %s (R01, R03, R10)', async (_case, path, status) => {
    server.use(http.get(path, () => HttpResponse.json({}, { status })));
    const { queryClient } = renderCount();

    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(screen.getByRole('status')).toHaveTextContent('null');
  });

  it('keeps the count when a later read of the same kind fails', async () => {
    const { queryClient } = renderCount();
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('2'));

    server.use(http.get(CODE_CHANGE_API, () => HttpResponse.json({}, { status: 500 })));
    await queryClient.refetchQueries();

    expect(screen.getByRole('status')).toHaveTextContent('2');
  });

  it.each([
    ['still has a temporary password (R12)', { mustChangePassword: true }],
    ['resigned everywhere (US-02 E71)', { hasResigned: true, activeCompany: null }],
    ['has no role at any company (US-02 H61)', { hasResigned: false, activeCompany: null }],
  ])('reads nothing while the user %s', async (_case, state) => {
    const read = vi.fn();
    server.use(
      http.get('*/api/backend/auth/me', () =>
        HttpResponse.json({ ...sessionUserFixture, ...state }),
      ),
      ...[PAYROLL_API, CODE_CHANGE_API, STATUS_API].map((path) =>
        http.get(path, () => {
          read(path);
          return HttpResponse.json({}, { status: 403 });
        }),
      ),
    );
    const { queryClient } = renderCount();

    await waitFor(() => expect(queryClient.getQueryData(authKeys.session)).toBeTruthy());
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(read).not.toHaveBeenCalled();
  });

  it('counts nothing, and reads no list, for someone who is not asked to decide requests (H76)', async () => {
    const read = vi.fn();
    server.use(
      http.get(STATUS_API, () => HttpResponse.json({ showsPendingApprovals: false })),
      ...[PAYROLL_API, CODE_CHANGE_API].map((path) =>
        http.get(path, () => {
          read(path);
          return HttpResponse.json([pendingApprovalFixture]);
        }),
      ),
    );
    const { queryClient } = renderCount();

    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(screen.getByRole('status')).toHaveTextContent('null');
    expect(read).not.toHaveBeenCalled();
  });

  it('counts nothing while it is not known whether the user decides requests', async () => {
    server.use(http.get(STATUS_API, () => HttpResponse.json({}, { status: 500 })));
    const { queryClient } = renderCount();

    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(screen.getByRole('status')).toHaveTextContent('null');
  });
});
