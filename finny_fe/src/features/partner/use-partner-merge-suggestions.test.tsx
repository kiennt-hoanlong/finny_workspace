import { useState } from 'react';

import { EApiErrorCode, EPartnerMergeSuggestionStatus } from '@finny/shared';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';

import { hasErrorCode } from '@/lib';
import {
  partnerFixture,
  partnerMergeSuggestionClosedBySystemFixture,
  partnerMergeSuggestionFixture,
  partnerMergeSuggestionPageFixture,
  partnerMergeSuggestionRejectedFixture,
  partnerPageFixture,
  renderWithProviders,
  server,
  toMergeSuggestionSummary,
} from '@/test-utils';

import { usePartnerQuery } from './hooks';
import { usePendingPartnerCodeChangeQuery } from './use-partner-code-changes';
import { usePartnersQuery } from './use-partner-list';
import {
  useConfirmPartnerMergeMutation,
  useCreatePartnerMergeSuggestionMutation,
  usePartnerMergeSuggestionPendingCountQuery,
  usePartnerMergeSuggestionQuery,
  usePartnerMergeSuggestionsQuery,
} from './use-partner-merge-suggestions';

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

/** Counts the GETs of each suggestion, leaving the answer to the default handler. */
const countSuggestionReads = (): ((id: string) => number) => {
  const reads: string[] = [];
  server.use(
    http.get<{ id: string }>('*/partner-merge-suggestions/:id', ({ params }) => {
      reads.push(params.id);
    }),
  );
  return (id) => reads.filter((read) => read === id).length;
};

const { id, first, second } = partnerMergeSuggestionFixture;
/** Another suggestion of the partner merged, on screen too: the merge closes it (QT-13.6). */
const otherId = partnerMergeSuggestionClosedBySystemFixture.id;

const ConfirmProbe = () => {
  const suggestion = usePartnerMergeSuggestionQuery(id);
  const other = usePartnerMergeSuggestionQuery(otherId);
  const pending = usePartnerMergeSuggestionPendingCountQuery();
  const codeChange = usePendingPartnerCodeChangeQuery(first.partner.id);
  const confirm = useConfirmPartnerMergeMutation();
  const onClick = () =>
    confirm.mutate({
      id,
      input: { keepPartnerId: second.partner.id, typedCode: first.partner.code },
    });
  return (
    <>
      <p>{suggestion.data?.status}</p>
      <p>{confirm.data?.decision?.misaCompanies.map(({ name }) => name).join(', ')}</p>
      <p>{pending.data === undefined ? '' : `pending ${pending.data}`}</p>
      <p>{codeChange.isSuccess ? 'code change read' : ''}</p>
      <p>{other.isSuccess ? 'other read' : ''}</p>
      <button onClick={onClick} type="button">
        confirm
      </button>
      <p>{confirm.isError ? 'not merged' : ''}</p>
      <p role="alert">
        {hasErrorCode(confirm.error, EApiErrorCode.PartnerMergeSuggestionDecided) ? 'decided' : ''}
      </p>
    </>
  );
};

/** The list with its status filter, as the page of suggestions holds it. */
const ListProbe = () => {
  const [status, setStatus] = useState<EPartnerMergeSuggestionStatus>(
    EPartnerMergeSuggestionStatus.Pending,
  );
  const suggestions = usePartnerMergeSuggestionsQuery({ status });
  const onClick = () => setStatus(EPartnerMergeSuggestionStatus.Rejected);
  return (
    <>
      <p>{suggestions.data?.items.map((item) => item.status).join(', ')}</p>
      <p>{suggestions.isPlaceholderData ? 'previous page' : ''}</p>
      <button onClick={onClick} type="button">
        rejected
      </button>
    </>
  );
};

/** "Đề xuất gộp" on the page of the first partner, with the picker of the second open. */
const CreateProbe = () => {
  const picker = usePartnersQuery({ isMerged: false });
  const viewed = usePartnerQuery(first.partner.id);
  const pending = usePartnerMergeSuggestionPendingCountQuery();
  const create = useCreatePartnerMergeSuggestionMutation();
  const onClick = () =>
    create.mutate({ firstPartnerId: first.partner.id, secondPartnerId: second.partner.id });
  const isRead = picker.isSuccess && viewed.isSuccess && pending.isSuccess;
  return (
    <>
      <p>{isRead ? 'read' : ''}</p>
      <button onClick={onClick} type="button">
        suggest
      </button>
      <p role="alert">
        {hasErrorCode(create.error, EApiErrorCode.PartnerMerged) ? 'merged meanwhile' : ''}
      </p>
    </>
  );
};

describe('partner merge suggestion hooks', () => {
  it('shows the merge, then reads the other suggestions and the partners again', async () => {
    const listReads = countGets('*/partner-merge-suggestions', partnerMergeSuggestionPageFixture);
    const codeChangeReads = countGets('*/partners/:id/code-changes/pending', null);
    const suggestionReads = countSuggestionReads();

    renderWithProviders(<ConfirmProbe />);
    await screen.findByText(EPartnerMergeSuggestionStatus.Pending);
    await screen.findByText('pending 3');
    await screen.findByText('code change read');
    await screen.findByText('other read');
    fireEvent.click(screen.getByRole('button', { name: 'confirm' }));

    await screen.findByText(EPartnerMergeSuggestionStatus.Merged);
    expect(await screen.findByText('Hoàn Long')).toBeInTheDocument();
    await waitFor(() => expect(listReads()).toBe(2));
    await waitFor(() => expect(codeChangeReads()).toBe(2));
    await waitFor(() => expect(suggestionReads(otherId)).toBe(2));
    expect(suggestionReads(id)).toBe(1);
  });

  it('reads the suggestion again when someone else decided first', async () => {
    const suggestionReads = countSuggestionReads();
    server.use(
      http.post('*/partner-merge-suggestions/:id/confirm', () =>
        HttpResponse.json({ code: EApiErrorCode.PartnerMergeSuggestionDecided }, { status: 409 }),
      ),
    );

    renderWithProviders(<ConfirmProbe />);
    await screen.findByText(EPartnerMergeSuggestionStatus.Pending);
    fireEvent.click(screen.getByRole('button', { name: 'confirm' }));

    expect(await screen.findByText('decided')).toBeInTheDocument();
    await waitFor(() => expect(suggestionReads(id)).toBe(2));
  });

  it('tells the failure at once, while what is on screen is still being read again', async () => {
    renderWithProviders(<ConfirmProbe />);
    await screen.findByText(EPartnerMergeSuggestionStatus.Pending);
    await screen.findByText('pending 3');
    await screen.findByText('code change read');
    server.use(
      http.post('*/partner-merge-suggestions/:id/confirm', () =>
        HttpResponse.json({ code: EApiErrorCode.PartnerMergeSuggestionDecided }, { status: 409 }),
      ),
      http.get('*/partner-merge-suggestions', async () => delay('infinite')),
      http.get('*/partner-merge-suggestions/:id', async () => delay('infinite')),
      http.get('*/partners/:id/code-changes/pending', async () => delay('infinite')),
    );

    fireEvent.click(screen.getByRole('button', { name: 'confirm' }));

    expect(await screen.findByText('decided')).toBeInTheDocument();
  });

  it('is not overwritten by what a try that failed read again, and which comes late', async () => {
    const reading = Promise.withResolvers<undefined>();
    const answered = vi.fn();
    renderWithProviders(<ConfirmProbe />);
    await screen.findByText(EPartnerMergeSuggestionStatus.Pending);
    server.use(
      http.post('*/partner-merge-suggestions/:id/confirm', () => HttpResponse.error(), {
        once: true,
      }),
      http.get(`*/partner-merge-suggestions/${id}`, async () => {
        await reading.promise;
        answered();
        return HttpResponse.json(partnerMergeSuggestionFixture);
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'confirm' }));
    expect(await screen.findByText('not merged')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'confirm' }));
    await screen.findByText(EPartnerMergeSuggestionStatus.Merged);
    await act(async () => {
      reading.resolve(undefined);
      await waitFor(() => expect(answered).toHaveBeenCalled());
      await delay(50);
    });

    expect(screen.getByText(EPartnerMergeSuggestionStatus.Merged)).toBeInTheDocument();
  });

  it('keeps the page shown while another status is read', async () => {
    server.use(
      http.get('*/partner-merge-suggestions', async ({ request }) => {
        const status = new URL(request.url).searchParams.get('status');
        if (status !== EPartnerMergeSuggestionStatus.Rejected) {
          return undefined;
        }
        await delay(100);
        return HttpResponse.json({
          ...partnerMergeSuggestionPageFixture,
          items: [toMergeSuggestionSummary(partnerMergeSuggestionRejectedFixture)],
        });
      }),
    );

    renderWithProviders(<ListProbe />);
    const shown = await screen.findByText(/^PENDING/);
    fireEvent.click(screen.getByRole('button', { name: 'rejected' }));

    expect(await screen.findByText('previous page')).toBeInTheDocument();
    expect(shown).toHaveTextContent(EPartnerMergeSuggestionStatus.Pending);
    expect(await screen.findByText(EPartnerMergeSuggestionStatus.Rejected)).toBeInTheDocument();
  });

  it('reads both partners and the picker again when a partner was merged meanwhile', async () => {
    const pickerReads = countGets('*/partners', partnerPageFixture);
    const viewedReads = countGets('*/partners/:id', partnerFixture);
    const listReads = countGets('*/partner-merge-suggestions', partnerMergeSuggestionPageFixture);
    server.use(
      http.post('*/partner-merge-suggestions', () =>
        HttpResponse.json({ code: EApiErrorCode.PartnerMerged }, { status: 409 }),
      ),
    );

    renderWithProviders(<CreateProbe />);
    await screen.findByText('read');
    fireEvent.click(screen.getByRole('button', { name: 'suggest' }));

    expect(await screen.findByText('merged meanwhile')).toBeInTheDocument();
    await waitFor(() => {
      expect(pickerReads()).toBe(2);
      expect(viewedReads()).toBe(2);
      expect(listReads()).toBe(2);
    });
  });

  it('tells why no suggestion was made at once, while the partners are still being read', async () => {
    renderWithProviders(<CreateProbe />);
    await screen.findByText('read');
    server.use(
      http.post('*/partner-merge-suggestions', () =>
        HttpResponse.json({ code: EApiErrorCode.PartnerMerged }, { status: 409 }),
      ),
      http.get('*/partner-merge-suggestions', async () => delay('infinite')),
      http.get('*/partners', async () => delay('infinite')),
      http.get('*/partners/:id', async () => delay('infinite')),
    );

    fireEvent.click(screen.getByRole('button', { name: 'suggest' }));

    expect(await screen.findByText('merged meanwhile')).toBeInTheDocument();
  });

  it('counts a suggestion made among those that wait', async () => {
    const listReads = countGets('*/partner-merge-suggestions', partnerMergeSuggestionPageFixture);
    renderWithProviders(<CreateProbe />);
    await screen.findByText('read');

    fireEvent.click(screen.getByRole('button', { name: 'suggest' }));

    await waitFor(() => expect(listReads()).toBe(2));
  });
});
