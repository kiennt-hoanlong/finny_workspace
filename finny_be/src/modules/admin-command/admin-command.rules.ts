import { ADMIN_COMMAND_TEXT } from './admin-command.report';

export interface INamedCompany {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
  /** Who stands as its chief accountant (QT-38). */
  chiefAccountantId: string | null;
}

/** One form for text typed by hand: Unicode NFC, trimmed, inner spaces and line breaks collapsed. */
export const tidyText = (text: string): string => text.normalize('NFC').trim().replace(/\s+/g, ' ');

const composeKey = (text: string): string => tidyText(text).toLocaleLowerCase('vi');

/** Two spellings of one document number share a key, so a document is used once (QT-48b c). */
export const composeDocumentKey = composeKey;

/** 3b: neither who runs the command nor who signed may be who the document is about. By name. */
export const findPeopleClash = (
  { runBy, signedBy }: { runBy: string; signedBy: string },
  accountName: string,
): string[] => {
  const target = composeKey(accountName);
  return [
    ...(composeKey(runBy) === target ? [ADMIN_COMMAND_TEXT.runnerIsTarget] : []),
    ...(composeKey(signedBy) === target ? [ADMIN_COMMAND_TEXT.signerIsTarget] : []),
  ];
};

export interface IUnlockFacts {
  isLocked: boolean;
  isEmergencyLocked: boolean;
  hasResigned: boolean;
  /** Those the document names. */
  companies: INamedCompany[];
  administratorCompanyIds: string[];
  resigningCompanyIds: string[];
  otherAdministratorCompanyIds: string[];
  /** The document says the other administrators forgot their password or are long absent. */
  areAdminsUnavailable: boolean;
}

/**
 * Whether the document may unlock the account: the reasons why not, empty when it may. One group
 * at a time: 3f, a resignation, which holds against an emergency lock too (QT-10 f); the account is
 * not locked; its owner is no administrator (QT-48a c); 3d, another administrator can do it. The
 * last two are not asked of an emergency lock, which nothing else opens (QT-10a e, QT-48 d).
 */
export const decideUnlock = ({
  isLocked,
  isEmergencyLocked,
  hasResigned,
  companies,
  administratorCompanyIds,
  resigningCompanyIds,
  otherAdministratorCompanyIds,
  areAdminsUnavailable,
}: IUnlockFacts): string[] => {
  if (hasResigned || companies.some(({ id }) => resigningCompanyIds.includes(id))) {
    return [ADMIN_COMMAND_TEXT.resigned];
  }
  if (!isLocked) {
    return [ADMIN_COMMAND_TEXT.notLocked];
  }
  if (isEmergencyLocked) {
    return [];
  }
  const without = companies.filter(({ id }) => !administratorCompanyIds.includes(id));
  if (without.length > 0) {
    return [ADMIN_COMMAND_TEXT.notAdministrator(without.map(({ name }) => name))];
  }
  if (areAdminsUnavailable) {
    return [];
  }
  return companies
    .filter(({ id }) => otherAdministratorCompanyIds.includes(id))
    .map(({ code }) => ADMIN_COMMAND_TEXT.otherAdministrator(code));
};
