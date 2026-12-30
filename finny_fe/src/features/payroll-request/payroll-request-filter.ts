import type { IPayrollRequestFilter } from '@finny/shared';

/** The filter of a list of requests (Bảng 3.8) as both routes read it: only what narrows it. */
export const toPayrollRequestQuery = ({
  status,
  isMissingFile,
}: IPayrollRequestFilter): Record<string, string> => ({
  ...(status ? { status } : {}),
  ...(isMissingFile ? { isMissingFile: 'true' } : {}),
});

export const isPayrollRequestFiltered = (filter: IPayrollRequestFilter): boolean =>
  Object.keys(toPayrollRequestQuery(filter)).length > 0;
