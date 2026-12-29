import { EApiErrorCode, ECompanyRole, EPartnerCodeChangeStatus } from '@finny/shared';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';

import { hasErrorCode } from '@/lib';
import { partnerCodeChangeFixture, renderWithProviders, server } from '@/test-utils';

import { partnerCodeChangeDetailOptions } from './queries';
import {
  useApprovePartnerCodeChangeMutation,
  usePartnerCodeChangeQuery,
  usePartnerCodeChangesWaitingForMeQuery,
  usePendingPartnerCodeChangeQuery,
} from './use-partner-code-changes';

import type { IPartnerCodeChange } from '@finny/shared';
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

/** "Đề nghị chờ tôi duyệt", which counts what waits for the caller next to the page. */
const WaitingProbe = () => {
  const waiting = usePartnerCodeChangesWaitingForMeQuery();
  return <p>{waiting.isSuccess ? `${waiting.data.length} waiting` : ''}</p>;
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

  it('reads again what waits for the caller, which the decision empties of the request', async () => {
    let waiting: IPartnerCodeChange[] = [partnerCodeChangeFixture];
    server.use(http.get('*/partner-code-changes/waiting-for-me', () => HttpResponse.json(waiting)));
    renderWithProviders(
      <>
        <ApproveProbe />
        <WaitingProbe />
      </>,
    );
    await screen.findByText(EPartnerCodeChangeStatus.Pending);
    await screen.findByText('1 waiting');

    waiting = [];
    fireEvent.click(screen.getByRole('button', { name: 'approve' }));

    expect(await screen.findByText('0 waiting')).toBeInTheDocument();
  });

  it('is not overwritten by a slower read that began before the decision', async () => {
    countGets('*/partner-code-changes/:id', partnerCodeChangeFixture);
    const { queryClient } = renderWithProviders(<ApproveProbe />);
    await screen.findByText(EPartnerCodeChangeStatus.Pending);

    let release = (): void => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const answered = vi.fn();
    server.use(
      http.get('*/partner-code-changes/:id', async () => {
        await held;
        answered();
        return HttpResponse.json(partnerCodeChangeFixture);
      }),
    );
    const { queryKey } = partnerCodeChangeDetailOptions(id);
    act(() => {
      void queryClient.refetchQueries({ queryKey });
    });
    fireEvent.click(screen.getByRole('button', { name: 'approve' }));
    await screen.findByText(EPartnerCodeChangeStatus.Approved);

    await act(async () => {
      release();
      await waitFor(() => expect(answered).toHaveBeenCalled());
      await delay(50);
    });

    expect(screen.getByText(EPartnerCodeChangeStatus.Approved)).toBeInTheDocument();
  });

  it('tells the failure at once, while what is on screen is still being read again', async () => {
    renderWithProviders(<ApproveProbe />);
    await screen.findByText(EPartnerCodeChangeStatus.Pending);
    await screen.findByText('pending read');
    server.use(
      http.post('*/partner-code-changes/:id/approve', () =>
        HttpResponse.json({ code: EApiErrorCode.PartnerCodeChangeDecided }, { status: 409 }),
      ),
      http.get('*/partner-code-changes/:id', async () => delay('infinite')),
      http.get('*/partners/:id/code-changes/pending', async () => delay('infinite')),
    );

    fireEvent.click(screen.getByRole('button', { name: 'approve' }));

    expect(await screen.findByText('decided')).toBeInTheDocument();
  });

  it('reads the request again when someone else decided first', async () => {
    const requestReads = countGets('*/partner-code-changes/:id', partnerCodeChangeFixture);
    const pendingReads = countGets('*/partners/:id/code-changes/pending', partnerCodeChangeFixture);
    server.use(
      http.post('*/partner-code-changes/:id/approve', () =>
        HttpResponse.json({ code: EApiErrorCode.PartnerCodeChangeDecided }, { status: 409 }),
      ),
    );

    renderWithProviders(<ApproveProbe />);
    await screen.findByText(EPartnerCodeChangeStatus.Pending);
    await screen.findByText('pending read');
    fireEvent.click(screen.getByRole('button', { name: 'approve' }));

    expect(await screen.findByText('decided')).toBeInTheDocument();
    await waitFor(() => expect(requestReads()).toBe(2));
    await waitFor(() => expect(pendingReads()).toBe(2));
  });
});
