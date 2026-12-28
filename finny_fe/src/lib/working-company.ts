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
let changesBegun = 0;

/**
 * Marks that this tab is moving its session to another company (FIN-01 UC 4.3), until the
 * returned function is called. The server may already work in the new company while this tab
 * still shows the old one: a read sent then is judged at the new company, and each refusal is
 * logged (FIN-01 NFR 11). Reads that repeat on their own skip their turn meanwhile.
 */
export const beginWorkingCompanyChange = (): (() => void) => {
  changesUnderway += 1;
  changesBegun += 1;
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
 * How many changes this tab has begun: an answer about the session asked for at another count is of
 * the company of before.
 */
export const getWorkingCompanyChangeCount = (): number => changesBegun;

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

/** The names of the two companies, once another tab moved the session (FIN-01 UC 4.3, 3b). */
export interface IWorkingCompanyMove {
  /** The company the session works in now. */
  movedCompany: string;
  /** The company this tab still works in. */
  tabCompany: string;
}

type TWorkingCompanyMoveReader = () => Promise<IWorkingCompanyMove | null>;

const readNoMove: TWorkingCompanyMoveReader = () => Promise.resolve(null);

let readMove = readNoMove;
/** Outlives the return of the session: the sentence that quotes it may still be on screen. */
let lastMove: IWorkingCompanyMove | null = null;
let isElsewhere = false;

/**
 * Tells the API client how to find where the session went, which the refusal does not say. `null`
 * when it cannot be told. Returns the function that removes the reader.
 */
export const setWorkingCompanyMoveReader = (reader: TWorkingCompanyMoveReader): (() => void) => {
  readMove = reader;
  return () => {
    if (readMove === reader) readMove = readNoMove;
  };
};

/** The session was found to work in another company than this tab. */
export const noteSessionElsewhere = (): void => {
  isElsewhere = true;
};

/** After a write refused because the session moved: whether the two companies can be named. */
export const learnWorkingCompanyMove = async (): Promise<boolean> => {
  const move = await readMove();
  if (!move) return false;
  lastMove = move;
  noteSessionElsewhere();
  return true;
};

export const getWorkingCompanyMove = (): IWorkingCompanyMove | null => lastMove;

/** Whether the session was found elsewhere since this tab and it last worked in the same company. */
export const isSessionElsewhere = (): boolean => isElsewhere;

/** The tab and the session work in the same company again. */
export const endSessionElsewhere = (): void => {
  isElsewhere = false;
};
