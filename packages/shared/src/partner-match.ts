/**
 * How the names of partners are compared (FIN-03 mục 1, "Tên chuẩn hóa"): to look for duplicates
 * (QT-21), and to tell whether an account is in the partner's name (QT-27.1 e).
 */
import type { IPartner } from './partner';

/**
 * The eight legal-form words "Tên chuẩn hóa" leaves out, written as the steps before leave them:
 * lower case, without diacritics.
 */
const LEGAL_FORM_WORDS = /\b(?:cong ty|cty|tnhh|co phan|cp|mtv|thuong mai|dich vu)\b/g;

/**
 * "Tên chuẩn hóa": lower case, without diacritics, any other character as a space, the spaces
 * collapsed, then the legal-form words left out. "Công ty TNHH Vật tư Minh An" becomes "vat tu minh
 * an". A name made of legal-form words alone becomes "".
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

const isWithin = (inner: string, outer: string): boolean => ` ${outer} `.includes(` ${inner} `);

/** Two match names are close ("gần giống") when one lies whole inside the other, word by word. */
export const areCloseMatchNames = (first: string, second: string): boolean =>
  isWithin(first, second) || isWithin(second, first);

/**
 * QT-27.1 e: whether the holder of a bank account is the partner by its name or one of its aliases,
 * the same "tên chuẩn hóa" or a close one. "CONG TY TNHH VAT TU MINH AN" is Công ty TNHH Vật tư Minh
 * An; "NGUYEN VAN A" is not, and the user is asked to call the partner before the account is saved.
 */
export const isHeldByPartner = (
  accountHolder: string,
  { name, aliases }: Pick<IPartner, 'name' | 'aliases'>,
): boolean => {
  const holder = toPartnerMatchName(accountHolder);
  return [name, ...aliases].map(toPartnerMatchName).some((own) => areCloseMatchNames(own, holder));
};
