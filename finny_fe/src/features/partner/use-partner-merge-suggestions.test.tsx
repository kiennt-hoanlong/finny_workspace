import { EApiErrorCode, EPartnerMergeSuggestionStatus } from '@finny/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { hasErrorCode } from '@/lib';
import {
  partnerMergeSuggestionClosedBySystemFixture,
  partnerMergeSuggestionFixture,
  partnerMergeSuggestionPageFixture,
  renderWithProviders,
  server,
} from '@/test-utils';

import { usePendingPartnerCodeChangeQuery } from './use-partner-code-changes';
import {
  useConfirmPartnerMergeMutation,
  usePartnerMergeSuggestionPendingCountQuery,
  usePartnerMergeSuggestionQuery,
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
      <p role="alert">
        {hasErrorCode(confirm.error, EApiErrorCode.PartnerMergeSuggestionDecided) ? 'decided' : ''}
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
    expect(screen.getByText('Hoàn Long')).toBeInTheDocument();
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

    expect(await screen.findByRole('alert')).toHaveTextContent('decided');
    await waitFor(() => expect(suggestionReads(id)).toBe(2));
  });
});
