import { WORKING_COMPANY_HEADER } from '@finny/shared';

type TWorkingCompanyReader = () => string | null;

const READ_METHODS = ['GET', 'HEAD'];

const readNoCompany: TWorkingCompanyReader = () => null;

let readWorkingCompanyId = readNoCompany;

/**
 * Tells the API client where to read the id of the company this tab works in. The session lives
 * in a feature, which `src/lib` cannot import, so the feature hands the reader in. Returns the
 * function that removes it.
 */
export const setWorkingCompanyReader = (reader: TWorkingCompanyReader): (() => void) => {
  readWorkingCompanyId = reader;
  return () => {
    if (readWorkingCompanyId === reader) readWorkingCompanyId = readNoCompany;
  };
};

/**
 * Adds the working company of this tab to a write (FIN-01 QT-08 d). The backend refuses the
 * write when the session has moved to another company since, in another tab.
 */
export const withWorkingCompany = (init?: RequestInit): RequestInit | undefined => {
  const method = init?.method?.toUpperCase() ?? 'GET';
  const companyId = READ_METHODS.includes(method) ? null : readWorkingCompanyId();
  if (!companyId) return init;
  const headers = new Headers(init?.headers);
  headers.set(WORKING_COMPANY_HEADER, companyId);
  return { ...init, headers };
};
