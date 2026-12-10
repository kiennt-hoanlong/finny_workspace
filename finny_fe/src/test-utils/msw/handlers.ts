import { http, HttpResponse } from 'msw';

import {
  bankFixture,
  hoanLongFixture,
  partnerBankAccountFixture,
  partnerDuplicatePageFixture,
  partnerFixture,
  partnerGroupFixture,
  partnerGroupPageFixture,
  partnerPageFixture,
  productFixture,
  productPageFixture,
} from './fixtures';

/** Default happy-path handlers. Override per test with `server.use(...)`. */
export const handlers = [
  http.get('*/products', () => HttpResponse.json(productPageFixture)),
  http.post('*/products', () => HttpResponse.json(productFixture, { status: 201 })),
  http.get('*/partners', () => HttpResponse.json(partnerPageFixture)),
  // Before `*/partners/:id`, which would take `duplicates` for an id.
  http.get('*/partners/duplicates', () => HttpResponse.json(partnerDuplicatePageFixture)),
  http.get('*/partners/:id', () => HttpResponse.json(partnerFixture)),
  http.post('*/partners', () => HttpResponse.json(partnerFixture, { status: 201 })),
  http.patch('*/partners/:id', () => HttpResponse.json(partnerFixture)),
  http.post('*/partners/:id/merge', () => HttpResponse.json(partnerFixture)),
  http.post('*/partners/:id/aliases', () => HttpResponse.json(partnerFixture)),
  http.get('*/partners/:id/bank-accounts', () => HttpResponse.json([partnerBankAccountFixture])),
  http.post('*/partners/:id/bank-accounts', () =>
    HttpResponse.json(partnerBankAccountFixture, { status: 201 }),
  ),
  http.patch('*/partners/:id/bank-accounts/:accountId', () =>
    HttpResponse.json(partnerBankAccountFixture),
  ),
  http.delete(
    '*/partners/:id/bank-accounts/:accountId',
    () => new HttpResponse(null, { status: 204 }),
  ),
  http.get('*/banks', () => HttpResponse.json([bankFixture])),
  http.get('*/partner-groups', () => HttpResponse.json(partnerGroupPageFixture)),
  http.post('*/partner-groups', () => HttpResponse.json(partnerGroupFixture, { status: 201 })),
  http.patch('*/partner-groups/:id', () => HttpResponse.json(partnerGroupFixture)),
  http.get('*/api/backend/auth/companies', () => HttpResponse.json([hoanLongFixture])),
];
