/** The address of a delete, which has no body: the version it was made on goes in the query. */
export const withExpectedVersion = (path: string, expectedUpdatedAt: string): string =>
  `${path}?${new URLSearchParams({ expectedUpdatedAt }).toString()}`;
