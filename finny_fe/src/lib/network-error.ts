/**
 * No answer came from this app's server: `fetch` got no response, or the connection dropped before
 * the body was all here. Made only where a request is sent and read (`api-client`, `http`): a bare
 * `TypeError` may as well be a bug of this app, and must not be told as a lost connection.
 */
export class NetworkError extends Error {
  constructor(cause?: unknown) {
    super('No answer from the server', { cause });
    this.name = 'NetworkError';
  }
}

/** For the `catch` of a call of the Fetch API, which rejects with a `TypeError` for a network failure. */
export const rejectAsNetworkError = (error: unknown): never => {
  throw error instanceof TypeError ? new NetworkError(error) : error;
};
