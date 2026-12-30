import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';

import { BACKEND_PROXY_PATH, FILE_UPLOAD_PATHS, OWN_UPLOAD_PATHS } from '@/lib/endpoints';
import { server } from '@/test-utils/msw';

vi.mock('zustand');

/** Where a test sent a file that the server of this app, which MSW stands in for, would refuse. */
const refusedUploads: string[] = [];

const recordRefusedUpload = ({ request }: { request: Request }): void => {
  const { pathname } = new URL(request.url);
  const isFile = request.headers.get('content-type')?.startsWith('multipart/form-data') ?? false;
  if (!isFile || !pathname.startsWith(`${BACKEND_PROXY_PATH}/`)) return;
  const path = pathname.slice(BACKEND_PROXY_PATH.length);
  if (![...FILE_UPLOAD_PATHS, ...OWN_UPLOAD_PATHS].includes(path)) refusedUploads.push(path);
};

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
// Before each test: some of them drop every listener when they end.
beforeEach(() => {
  server.events.on('request:start', recordRefusedUpload);
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
  server.events.removeListener('request:start', recordRefusedUpload);
  expect(
    refusedUploads.splice(0),
    'The server answers 415 there: add the path to FILE_UPLOAD_PATHS (src/lib/endpoints.ts)',
  ).toEqual([]);
});
afterAll(() => server.close());

// jsdom has no modal dialog: showModal/close toggle `open`, as browsers do.
if (typeof HTMLDialogElement !== 'undefined') {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
}
