import { EApiErrorCode, ECompanyRole, EPartnerCodeChangeStatus } from '@finny/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { hasErrorCode } from '@/lib';
import { partnerCodeChangeFixture, renderWithProviders, server } from '@/test-utils';

import {
  useApprovePartnerCodeChangeMutation,
  usePartnerCodeChangeQuery,
  usePendingPartnerCodeChangeQuery,
} from './use-partner-code-changes';

import type { JsonBodyType } from 'msw';

/** Counts the GETs to `path`, answering each with `body`. */
const countGets = (path: string, body: JsonBodyType): (() => number) => {
  let count = 0;
  server.use(
    http.get(path, () => {
      count += 1;
      return HttpResponse.json(body);
    }),
  );
  return () => count;
};

const { id, partner } = partnerCodeChangeFixture;

const ApproveProbe = () => {
  const change = usePartnerCodeChangeQuery(id);
  const pending = usePendingPartnerCodeChangeQuery(partner.id);
  const approve = useApprovePartnerCodeChangeMutation();
  const onClick = () => approve.mutate({ id, input: { role: ECompanyRole.Ceo } });
  return (
    <>
      <p>{change.data?.status}</p>
      <p>{change.data?.misaCompanies.map(({ name }) => name).join(', ')}</p>
      <p>{pending.isSuccess ? 'pending read' : ''}</p>
      <button onClick={onClick} type="button">
        approve
      </button>
      <p role="alert">
        {hasErrorCode(approve.error, EApiErrorCode.PartnerCodeChangeDecided) ? 'decided' : ''}
      </p>
    </>
  );
};

describe('partner code change hooks', () => {
  it('shows the request as approving left it, and reads the partner again', async () => {
    const requestReads = countGets('*/partner-code-changes/:id', partnerCodeChangeFixture);
    const pendingReads = countGets('*/partners/:id/code-changes/pending', partnerCodeChangeFixture);

    renderWithProviders(<ApproveProbe />);
    await screen.findByText(EPartnerCodeChangeStatus.Pending);
    await screen.findByText('pending read');
    fireEvent.click(screen.getByRole('button', { name: 'approve' }));

    await screen.findByText(EPartnerCodeChangeStatus.Approved);
    expect(screen.getByText('Hoàn Long')).toBeInTheDocument();
    await waitFor(() => expect(pendingReads()).toBe(2));
    expect(requestReads()).toBe(1);
  });

  it('reads the request again when someone else decided first', async () => {
    const requestReads = countGets('*/partner-code-changes/:id', partnerCodeChangeFixture);
    server.use(
      http.post('*/partner-code-changes/:id/approve', () =>
        HttpResponse.json({ code: EApiErrorCode.PartnerCodeChangeDecided }, { status: 409 }),
      ),
    );

    renderWithProviders(<ApproveProbe />);
    await screen.findByText(EPartnerCodeChangeStatus.Pending);
    fireEvent.click(screen.getByRole('button', { name: 'approve' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('decided');
    await waitFor(() => expect(requestReads()).toBe(2));
  });
});
