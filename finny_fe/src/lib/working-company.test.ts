import { WORKING_COMPANY_HEADER } from '@finny/shared';
import { http, HttpResponse } from 'msw';
import { z } from 'zod';

import { server } from '@/test-utils/msw';

import { apiClient } from './api-client';
import {
  beginWorkingCompanyChange,
  isWorkingCompanyChanging,
  setWorkingCompanyReader,
} from './working-company';

const okSchema = z.object({ ok: z.boolean() });

const recordCompanyHeader = (method: 'get' | 'post' | 'patch' | 'delete'): (() => unknown) => {
  let seen: unknown = 'not called';
  server.use(
    http[method]('*/api/backend/things', ({ request }) => {
      seen = request.headers.get(WORKING_COMPANY_HEADER);
      return HttpResponse.json({ ok: true });
    }),
  );
  return () => seen;
};

describe('the working company on requests to the backend', () => {
  it.each(['post', 'patch', 'delete'] as const)('travels with a %s request', async (method) => {
    const getSeen = recordCompanyHeader(method);
    const stop = setWorkingCompanyReader(() => 'c-1');
    await apiClient('/things', okSchema, { method: method.toUpperCase(), body: '{}' });
    stop();
    expect(getSeen()).toBe('c-1');
  });

  it('is read when the request is sent, so a tab keeps sending the company it knows', async () => {
    const getSeen = recordCompanyHeader('post');
    let companyId = 'c-1';
    const stop = setWorkingCompanyReader(() => companyId);
    companyId = 'c-2';
    await apiClient('/things', okSchema, { method: 'POST', body: '{}' });
    stop();
    expect(getSeen()).toBe('c-2');
  });

  it('does not travel with a read', async () => {
    const getSeen = recordCompanyHeader('get');
    const stop = setWorkingCompanyReader(() => 'c-1');
    await apiClient('/things', okSchema);
    stop();
    expect(getSeen()).toBeNull();
  });

  it.each([
    ['the session has no working company', () => setWorkingCompanyReader(() => null)],
    ['nothing registered a reader', () => () => undefined],
    [
      'the reader was removed',
      () => {
        setWorkingCompanyReader(() => 'c-1')();
        return () => undefined;
      },
    ],
  ])('is left out when %s', async (_case, arrange) => {
    const getSeen = recordCompanyHeader('post');
    const stop = arrange();
    await apiClient('/things', okSchema, { method: 'POST', body: '{}' });
    stop();
    expect(getSeen()).toBeNull();
  });
});

describe('a change of the working company in this tab', () => {
  it('lasts until every change begun has ended, each ending counted once', () => {
    expect(isWorkingCompanyChanging()).toBe(false);
    const endFirst = beginWorkingCompanyChange();
    const endSecond = beginWorkingCompanyChange();

    endFirst();
    endFirst();
    expect(isWorkingCompanyChanging()).toBe(true);

    endSecond();
    expect(isWorkingCompanyChanging()).toBe(false);
  });
});
