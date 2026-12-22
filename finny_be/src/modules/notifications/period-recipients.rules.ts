import { chooseCompanyRecipients } from './notification-recipients.rules';

interface IDirectorsInput {
  /** Active CEOs by company, in the order of the company codes. */
  directorsByCompany: ReadonlyMap<string, readonly string[]>;
  rootCompanyId: string;
  /** The company of the period. */
  companyId: string;
}

export interface IPeriodReopenRecipientsInput extends IDirectorsInput {
  /** Whoever the reopening is put to: the opener, or the requester of a confirmed request. */
  openerId: string;
  /** The named chief accountant of the company (FIN-01 QT-38), when active; `null` for none. */
  chiefAccountantId: string | null;
}

/** The root company first, then the others in the order of their codes; never `companyId`. */
const otherCompanies = ({
  directorsByCompany,
  rootCompanyId,
  companyId,
}: IDirectorsInput): string[] =>
  [rootCompanyId, ...directorsByCompany.keys()].filter(
    (id, index, all) => id !== companyId && all.indexOf(id) === index,
  );

/**
 * "Tổng giám đốc của công ty còn lại" (QT-84 f, g, j): the CEOs of the first other company that
 * has one, left out who must not be told.
 */
export const chooseOtherCompanyDirectors = (
  input: IDirectorsInput & { excludedIds: readonly string[] },
): string[] => {
  const excluded = new Set(input.excludedIds);
  return (
    otherCompanies(input)
      .map((id) => (input.directorsByCompany.get(id) ?? []).filter((user) => !excluded.has(user)))
      .find((ids) => ids.length > 0) ?? []
  );
};

/**
 * Bảng 3.1 dòng 3 (QT-84 f, j): the CEOs of the company but the opener; when the opener is one of
 * them, the CEO of the other company too; a company without a CEO tells the root's (FIN-04 QT-35
 * b). The named chief accountant is added when someone else opened.
 */
export const choosePeriodReopenRecipients = (input: IPeriodReopenRecipientsInput): string[] => {
  const { companyId, openerId, chiefAccountantId, directorsByCompany, rootCompanyId } = input;
  const own = directorsByCompany.get(companyId) ?? [];
  const isOpenerCeo = own.includes(openerId);
  const ceos = isOpenerCeo
    ? [
        ...own.filter((id) => id !== openerId),
        ...chooseOtherCompanyDirectors({ ...input, excludedIds: [openerId] }),
      ]
    : chooseCompanyRecipients({
        companyId,
        excludedIds: [openerId],
        directorsByCompany,
        rootCompanyId,
      });
  const chief =
    chiefAccountantId !== null && chiefAccountantId !== openerId ? [chiefAccountantId] : [];
  return [...new Set([...ceos, ...chief])];
};

/**
 * Bảng 3.1 dòng 19: the named chief accountant, unless they reopened it themselves. A company
 * without one tells its CEO instead (Bảng 3.1, chữ đầu tin), never the opener: another CEO of the
 * company, else the CEOs of one other company, the root first (QT-84 j, FIN-04 QT-35 b).
 */
export const chooseRelockRecipients = (input: IPeriodReopenRecipientsInput): string[] => {
  if (input.chiefAccountantId !== null) {
    return input.chiefAccountantId === input.openerId ? [] : [input.chiefAccountantId];
  }
  const own = (input.directorsByCompany.get(input.companyId) ?? []).filter(
    (id) => id !== input.openerId,
  );
  return own.length > 0
    ? own
    : chooseOtherCompanyDirectors({ ...input, excludedIds: [input.openerId] });
};
