/** The response is not what the caller's schema describes: one of the two sides has a bug. */
export class ApiContractError extends Error {
  constructor(cause: unknown) {
    super('Unexpected response shape', { cause });
    this.name = 'ApiContractError';
  }
}
