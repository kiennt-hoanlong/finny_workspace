/** What tells an account of a partner apart. */
export interface IBankAccountIdentity {
  bankId: string;
  /** The SWIFT code typed in at "Ngân hàng nước ngoài"; `null` at a bank of the catalogue. */
  foreignSwiftCode: string | null;
  accountNo: string;
}

/** Ends a SWIFT code of 11 characters that names the head office, as its first 8 alone do. */
const HEAD_OFFICE = 'XXX';
const HEAD_OFFICE_CODE = /^(.{8})XXX$/;

/** Every way to write the SWIFT code of one place: DEUTDEFF is DEUTDEFFXXX (QT-08). */
export const listSameSwiftCodes = (swiftCode: string): string[] => {
  const short = swiftCode.replace(HEAD_OFFICE_CODE, '$1');
  return short.length === 8 ? [short, `${short}${HEAD_OFFICE}`] : [short];
};

/**
 * QT-08: two accounts of a partner with one key are the same account. The bank and the number tell
 * it, and at "Ngân hàng nước ngoài", one row of the catalogue for every foreign bank, the SWIFT code
 * and the number.
 */
export const composeBankAccountKey = ({
  bankId,
  foreignSwiftCode,
  accountNo,
}: IBankAccountIdentity): string =>
  `${foreignSwiftCode === null ? bankId : listSameSwiftCodes(foreignSwiftCode)[0]}/${accountNo}`;
