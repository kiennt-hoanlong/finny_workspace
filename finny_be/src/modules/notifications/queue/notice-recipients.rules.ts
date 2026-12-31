/**
 * FIN-04 "Xếp mã pháp nhân": codes compared character by character from the left, whatever the
 * case, as a spreadsheet sorts text. HL comes before MDR and before HL-2; HL-10 before HL-2.
 */
export const compareCompanyCodes = (left: string, right: string): number => {
  const a = left.toLowerCase();
  const b = right.toLowerCase();
  if (a === b) {
    return 0;
  }
  return a < b ? -1 : 1;
};

export interface ICompanyDirectors {
  companyId: string;
  companyCode: string;
  /** The active CEOs of the company. */
  directorIds: readonly string[];
}

export interface IStandInInput {
  /** The company of the event; `null` for an event of no company, which starts at the root. */
  companyId: string | null;
  rootCompanyId: string;
  companies: readonly ICompanyDirectors[];
  /** Whoever the notice is about, or could not receive it: never chosen. */
  excludedIds: readonly string[];
}

/**
 * FIN-04 "Chọn người nhận khi không còn ai": the active CEOs of the company of the event; when
 * it has none, those of the root company; when that has none either, those of the other company
 * with the lowest code that has one. Empty: nobody is left, and no notice is written.
 */
export const chooseStandIns = ({
  companyId,
  rootCompanyId,
  companies,
  excludedIds,
}: IStandInInput): string[] => {
  const excluded = new Set(excludedIds);
  const directorsOf = (id: string): string[] =>
    (companies.find((company) => company.companyId === id)?.directorIds ?? []).filter(
      (directorId) => !excluded.has(directorId),
    );
  const first = [companyId ?? rootCompanyId, rootCompanyId];
  const others = [...companies]
    .filter((company) => !first.includes(company.companyId))
    .sort((left, right) => compareCompanyCodes(left.companyCode, right.companyCode))
    .map((company) => company.companyId);
  for (const id of [...first, ...others]) {
    const directors = directorsOf(id);
    if (directors.length > 0) {
      return directors;
    }
  }
  return [];
};

export interface IAlertRecipientsInput {
  /** The company of the failed notice; `null` for a notice of no company. */
  companyId: string | null;
  /** Who the failed notice was for: never told about their own notice. */
  recipientId: string;
  /** The active administrators of that company; empty for a notice of no company. */
  companyAdministratorIds: readonly string[];
  rootAdministratorIds: readonly string[];
  rootCompanyId: string;
  companies: readonly ICompanyDirectors[];
}

export interface IAlertRecipients {
  recipientIds: string[];
  /** They are administrators: told as holders of that role. Otherwise CEOs standing in. */
  areAdministrators: boolean;
  /**
   * The notice was for an administrator, and whoever is told stands in for them: they cannot
   * send it again, they pass the word.
   */
  isStandInForRecipient: boolean;
  /** The company of the notice has no administrator who could send it again. */
  hasNoCompanyAdministrator: boolean;
}

/**
 * FIN-04 "Báo quản trị viên khi tin lỗi hẳn", who is told: the administrators of the company of
 * the notice; those of the root company when it has none, or the notice belongs to no company.
 * The recipient of the failed notice is left out; when that leaves nobody, a CEO stands in.
 */
export const chooseAlertRecipients = ({
  companyId,
  recipientId,
  companyAdministratorIds,
  rootAdministratorIds,
  rootCompanyId,
  companies,
}: IAlertRecipientsInput): IAlertRecipients => {
  const hasNoCompanyAdministrator = companyId !== null && companyAdministratorIds.length === 0;
  const administrators =
    companyAdministratorIds.length > 0 ? companyAdministratorIds : rootAdministratorIds;
  const others = administrators.filter((id) => id !== recipientId);
  if (others.length > 0) {
    return {
      recipientIds: [...new Set(others)],
      areAdministrators: true,
      isStandInForRecipient: false,
      hasNoCompanyAdministrator,
    };
  }
  return {
    recipientIds: chooseStandIns({
      companyId,
      rootCompanyId,
      companies,
      excludedIds: [recipientId],
    }),
    areAdministrators: false,
    isStandInForRecipient: administrators.includes(recipientId),
    hasNoCompanyAdministrator,
  };
};
