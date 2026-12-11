import { EPartnerDuplicateSignal } from '@finny/shared';

/**
 * The eight legal-form words "Tên chuẩn hóa" leaves out (FIN-03 overview, mục 1), written as the
 * steps before leave them: lower case, without diacritics.
 */
const LEGAL_FORM_WORDS = /\b(?:cong ty|cty|tnhh|co phan|cp|mtv|thuong mai|dich vu)\b/g;

/**
 * "Tên chuẩn hóa" (FIN-03 overview, mục 1): lower case, without diacritics, any other character as
 * a space, the spaces collapsed, then the legal-form words left out. "Công ty TNHH Vật tư Minh An"
 * becomes "vat tu minh an". A name made of legal-form words alone becomes "", which matches nothing.
 */
export const toPartnerMatchName = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(LEGAL_FORM_WORDS, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * QT-22 b: a name the partner already carries, so it is not kept again as an alias: its "tên chuẩn
 * hóa" is that of one of `names`, the partner's name and aliases. A name of legal-form words alone
 * names no one, so it is never kept either.
 */
export const carriesName = (names: readonly string[], name: string): boolean => {
  const matchName = toPartnerMatchName(name);
  return matchName === '' || names.some((other) => toPartnerMatchName(other) === matchName);
};

/** Two match names are close when one lies whole inside the other, word by word (mục 1). */
export const isWithin = (inner: string, outer: string): boolean =>
  ` ${outer} `.includes(` ${inner} `);

/** Phones are compared without spaces, dots and dashes: "024 3888 0002" is "024.3888.0002". */
export const toPhoneKey = (value: string): string => value.replace(/[\s.-]/g, '');

/** Emails are compared in any case. */
export const toEmailKey = (value: string): string => value.trim().toLowerCase();

/** What QT-21 compares of a partner. */
export interface IMatchablePartner {
  name: string;
  aliases: readonly { name: string }[];
  taxCode: string | null;
  identityNo: string | null;
  /** QT-13.3 f: the ID numbers of partners merged into it, compared like its own. */
  otherIdentityNos?: readonly string[];
  /** "Công ty trong nhóm": two partners of one company count as one tax code (QT-06 c). */
  internalCompanyId: string | null;
  phone: string | null;
  email: string | null;
  bankAccounts: readonly { accountNo: string }[];
}

const matchNamesOf = (partner: IMatchablePartner): string[] =>
  [partner.name, ...partner.aliases.map(({ name }) => name)]
    .map(toPartnerMatchName)
    .filter((name) => name !== '');

const sameKey = (
  first: string | null,
  second: string | null,
  toKey: (value: string) => string,
): boolean => {
  if (first === null || second === null) {
    return false;
  }
  const key = toKey(first);
  return key !== '' && key === toKey(second);
};

/** Its own ID number and those it took from partners merged into it (QT-13.3 f). */
export const identityNosOf = ({
  identityNo,
  otherIdentityNos = [],
}: Pick<IMatchablePartner, 'identityNo' | 'otherIdentityNos'>): string[] =>
  identityNo === null ? [...otherIdentityNos] : [identityNo, ...otherIdentityNos];

/**
 * The QT-21 b signals two partners share, strongest first. A pair with a name in common is not
 * also called close. Two partners of one company of the group share the tax code (QT-06 c).
 */
export const findSharedSignals = (
  first: IMatchablePartner,
  second: IMatchablePartner,
): EPartnerDuplicateSignal[] => {
  const signals: EPartnerDuplicateSignal[] = [];
  if (
    sameKey(first.taxCode, second.taxCode, (value) => value) ||
    sameKey(first.internalCompanyId, second.internalCompanyId, (value) => value)
  ) {
    signals.push(EPartnerDuplicateSignal.TaxCode);
  }
  const firstIdentityNos = identityNosOf(first);
  if (identityNosOf(second).some((identityNo) => firstIdentityNos.includes(identityNo))) {
    signals.push(EPartnerDuplicateSignal.IdentityNo);
  }
  const accounts = new Set(first.bankAccounts.map(({ accountNo }) => accountNo));
  if (second.bankAccounts.some(({ accountNo }) => accounts.has(accountNo))) {
    signals.push(EPartnerDuplicateSignal.BankAccount);
  }
  const firstNames = matchNamesOf(first);
  const secondNames = matchNamesOf(second);
  if (firstNames.some((name) => secondNames.includes(name))) {
    signals.push(EPartnerDuplicateSignal.SameName);
  } else if (
    firstNames.some((name) =>
      secondNames.some((other) => isWithin(name, other) || isWithin(other, name)),
    )
  ) {
    signals.push(EPartnerDuplicateSignal.SimilarName);
  }
  if (sameKey(first.phone, second.phone, toPhoneKey)) {
    signals.push(EPartnerDuplicateSignal.Phone);
  }
  if (sameKey(first.email, second.email, toEmailKey)) {
    signals.push(EPartnerDuplicateSignal.Email);
  }
  return signals;
};
