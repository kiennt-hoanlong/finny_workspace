import { http, HttpResponse } from 'msw';

import { productFixture, productPageFixture } from './fixtures';

/** Default happy-path handlers. Override per test with `server.use(...)`. */
export const handlers = [
  http.get('*/products', () => HttpResponse.json(productPageFixture)),
  http.post('*/products', () => HttpResponse.json(productFixture, { status: 201 })),
];
