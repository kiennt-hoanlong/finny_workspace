import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EJournalEntryStatus,
  EManualEntryControl,
} from '@finny/shared';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { findBookRateOverrides } from './journal-book-rate.rules';
import { toLineInput, TSavedEntry } from './journal-entry-saved';
import { IPostingAccount } from './ledger-catalog.service';

export type TPostingAccounts = ReadonlyMap<string, Pick<IPostingAccount, 'code' | 'manualControl'>>;

interface IPostedEntryAudit {
  companyId: string;
  actorId: string;
  entryNumber: string;
  documentNumber: string;
  /** Someone typed the document number, rather than Finny giving it. */
  isDocumentNumberTyped: boolean;
  isAttachmentMissing: boolean;
  accounts: TPostingAccounts;
}

/** The codes of the "Nhạy cảm" accounts among the lines, each once, sorted. */
export const findSensitiveAccountCodes = (
  { lines }: { lines: readonly { accountId: string }[] },
  accounts: TPostingAccounts,
): string[] => {
  const codes = lines.flatMap(({ accountId }) => {
    const account = accounts.get(accountId);
    return account?.manualControl === EManualEntryControl.Sensitive ? [account.code] : [];
  });
  return [...new Set(codes)].sort();
};

/** Data-design section 6: the posting of an entry with its flags of exception. */
export const composePostAudit = (
  entry: TSavedEntry,
  {
    companyId,
    actorId,
    entryNumber,
    documentNumber,
    isDocumentNumberTyped,
    isAttachmentMissing,
    accounts,
  }: IPostedEntryAudit,
): IAuditEntry => ({
  action: EAuditAction.Post,
  objectType: EAuditObjectType.JournalEntry,
  module: EAuditModule.Fin13,
  objectId: entry.id,
  companyId,
  before: { status: entry.status, version: entry.version },
  after: {
    status: EJournalEntryStatus.Posted,
    entryNumber,
    documentNumber,
    kind: entry.kind,
    origin: entry.origin,
    reversesEntryId: entry.reversesEntryId,
    reversalBasis: entry.reversalBasis,
    initiatedBy: actorId,
    missingAttachment: isAttachmentMissing,
    manualDocumentNumber: isDocumentNumberTyped
      ? { number: documentNumber, documentTypeId: entry.documentTypeId }
      : null,
    sensitiveAccounts: findSensitiveAccountCodes(entry, accounts),
    bookRateOverridden: findBookRateOverrides({
      kind: entry.kind,
      lines: entry.lines.map((line) => ({
        ...toLineInput(line),
        lineNo: line.lineNo,
        suggestedBookRate: line.suggestedBookRate?.toFixed(6) ?? null,
      })),
    }),
  },
});
