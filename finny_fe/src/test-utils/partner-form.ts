import { within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { partnerFixture } from './msw/fixtures';
import { server } from './msw/server';

import type {
  EApiErrorCode,
  IPartner,
  IPartnerDuplicateSuggestion,
  IPartnerWithSavedAlias,
  ISavedPartner,
} from '@finny/shared';

const savedPartnerFixture: ISavedPartner = { ...partnerFixture, createdMergeSuggestions: [] };

/**
 * Answers the search for likely duplicates with `suggestions`, and keeps the body of every
 * search and of every `POST /partners`, which `created` answers once `hold` is over.
 */
export const answerPartners = (
  suggestions: IPartnerDuplicateSuggestion[] = [],
  created: ISavedPartner = savedPartnerFixture,
  hold?: Promise<void>,
) => {
  const requests = { searches: [] as unknown[], bodies: [] as unknown[] };
  server.use(
    http.post('*/partners/duplicate-suggestions', async ({ request }) => {
      requests.searches.push(await request.json());
      return HttpResponse.json(suggestions);
    }),
    http.post('*/partners', async ({ request }) => {
      requests.bodies.push(await request.json());
      await hold;
      return HttpResponse.json(created, { status: 201 });
    }),
  );
  return requests;
};

/**
 * Answers whether a code is taken (5c): one of `taken` is. Every answer waits for `hold`. Keeps
 * every code asked about.
 */
export const answerCodeChecks = (taken: string[], hold?: Promise<void>) => {
  const asked: (string | null)[] = [];
  server.use(
    http.get('*/partners/code-check', async ({ request }) => {
      const code = new URL(request.url).searchParams.get('code');
      asked.push(code);
      await hold;
      return HttpResponse.json({ code, isTaken: code !== null && taken.includes(code) });
    }),
  );
  return asked;
};

export interface IPartnerAnswers {
  /** A new failure for every request, in place of the partner. */
  failure?: () => Response;
  /** Every answer waits for this. */
  hold?: Promise<void>;
  /** What the partner answered holds in place of the fields of `partnerFixture`. */
  partner?: Partial<IPartner>;
}

/**
 * The partner as the backend answers the name kept for it (QT-22 b). `isKnownName`: the partner
 * goes by it already, and nothing new is kept.
 */
export const withSavedAlias = (
  partner: IPartner,
  name: string,
  isKnownName = false,
): IPartnerWithSavedAlias =>
  isKnownName
    ? { ...partner, savedAlias: null }
    : { ...partner, aliases: [...partner.aliases, name], savedAlias: name };

/**
 * Answers `POST /partners/:id/aliases` with the partner of that id carrying the new name, and keeps
 * the partner id and the body of every request.
 */
export const answerAliases = ({
  failure,
  hold,
  partner,
  isKnownName,
}: IPartnerAnswers & { isKnownName?: boolean } = {}) => {
  const requests: { id: unknown; body: unknown }[] = [];
  server.use(
    http.post('*/partners/:id/aliases', async ({ request, params }) => {
      const body = (await request.json()) as { name: string };
      requests.push({ id: params.id, body });
      await hold;
      if (failure) return failure();
      const answered = { ...partnerFixture, ...partner, id: String(params.id) };
      return HttpResponse.json(withSavedAlias(answered, body.name, isKnownName));
    }),
  );
  return requests;
};

/**
 * Answers `PATCH /partners/:id` with the partner of that id, or refuses it with `failure`; keeps
 * the body of every request.
 */
export const answerPartnerUpdates = ({ failure, hold, partner }: IPartnerAnswers = {}) => {
  const bodies: unknown[] = [];
  server.use(
    http.patch('*/partners/:id', async ({ request, params }) => {
      bodies.push(await request.json());
      await hold;
      if (failure) return failure();
      return HttpResponse.json({ ...partnerFixture, ...partner, id: params.id });
    }),
  );
  return bodies;
};

/** A refusal of the backend with `code`; `mentions`: what its sentence names. */
export const refusePartner =
  (code: EApiErrorCode, status: number, mentions: string[] = []) =>
  () =>
    HttpResponse.json({ code, mentions }, { status });

/**
 * Picks a partner in the "Có phải là …?" dialog by its radio button: in the table of a wide
 * screen, where the row takes the click too, or in the cards of a phone, where the radio is all
 * there is.
 */
export const pickSuggestion = async (
  dialog: HTMLElement,
  code: string,
  view: 'table' | 'list' = 'table',
) => userEvent.click(within(within(dialog).getByRole(view)).getByLabelText(`Select ${code}`));
