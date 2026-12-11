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

let changesUnderway = 0;

/**
 * Marks that this tab is moving its session to another company (FIN-01 UC 4.3), until the
 * returned function is called. The server may already work in the new company while this tab
 * still shows the old one: a read sent then is judged at the new company, and each refusal is
 * logged (FIN-01 NFR 11). Reads that repeat on their own skip their turn meanwhile.
 */
export const beginWorkingCompanyChange = (): (() => void) => {
  changesUnderway += 1;
  let isEnded = false;
  return () => {
    if (isEnded) return;
    isEnded = true;
    changesUnderway -= 1;
  };
};

/** Whether this tab is moving its session to another company (`beginWorkingCompanyChange`). */
export const isWorkingCompanyChanging = (): boolean => changesUnderway > 0;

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
