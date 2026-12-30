import { EJournalNoticeCode, EMissingAttachmentReason, IJournalNotice } from '@finny/shared';
import { INumberHolder } from './journal-numbering.rules';
import { findSensitiveAccountCodes, TPostingAccounts } from './journal-posting-audit';

/** UC 4.4 exception 5c: someone took the number the form showed. */
export const composeNumberNotices = (
  expectedNumber: string | null,
  assignedNumber: string,
): IJournalNotice[] =>
  expectedNumber === null || expectedNumber === assignedNumber
    ? []
    : [
        {
          code: EJournalNoticeCode.DocumentNumberReassigned,
          params: { expectedNumber, assignedNumber },
        },
      ];

/** UC 4.4 5b: `holder`, an entry of other partners, has the number typed on this one as well. */
export const composeRepeatedNumberNotices = (
  holder: Pick<INumberHolder, 'entryNumber'> | null,
  { documentNumber, cycleKey }: { documentNumber: string; cycleKey: string },
): IJournalNotice[] =>
  holder === null
    ? []
    : [
        {
          code: EJournalNoticeCode.DocumentNumberRepeated,
          params: { documentNumber, entryNumber: holder.entryNumber, cycleKey },
        },
      ];

/** UC 4.4 steps 7a to 7c: the entry is posted all the same, with a notice (QT-11 e). */
export const composeAttachmentNotices = (
  reasons: EMissingAttachmentReason[],
  entry: { lines: readonly { accountId: string }[] },
  accounts: TPostingAccounts,
): IJournalNotice[] => {
  if (reasons.length === 0) return [];
  const accountCodes = reasons.includes(EMissingAttachmentReason.SensitiveAccount)
    ? findSensitiveAccountCodes(entry, accounts)
    : [];
  return [{ code: EJournalNoticeCode.MissingAttachment, params: { reasons, accountCodes } }];
};
