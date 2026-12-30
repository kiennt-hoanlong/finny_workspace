import {
  EExchangeRateType,
  EJournalEntryOrigin,
  EManualEntryControl,
  EMissingAttachmentReason,
} from '@finny/shared';
import {
  findMissingAttachmentReasons,
  IAttachmentCheck,
  isMissingAttachment,
} from './journal-attachment.rules';

const { DocumentType, SensitiveAccount, ContractRate } = EMissingAttachmentReason;

const FREE_LINE = { manualEntryControl: EManualEntryControl.Free, rateType: null };
const SENSITIVE_LINE = { ...FREE_LINE, manualEntryControl: EManualEntryControl.Sensitive };
const CONTRACT_LINE = { ...FREE_LINE, rateType: EExchangeRateType.Contract };

const compose = (overrides: Partial<IAttachmentCheck> = {}): IAttachmentCheck => ({
  origin: EJournalEntryOrigin.Manual,
  isFileAskedByDocumentType: false,
  lines: [FREE_LINE, FREE_LINE],
  attachedFileCount: 0,
  ...overrides,
});

describe('isMissingAttachment (QT-11, QT-68, QT-70)', () => {
  it.each<[string, Partial<IAttachmentCheck>, EMissingAttachmentReason[]]>([
    ['nothing asks for a file', {}, []],
    ['the document type asks for it', { isFileAskedByDocumentType: true }, [DocumentType]],
    [
      'a line is on a sensitive account',
      { lines: [FREE_LINE, SENSITIVE_LINE] },
      [SensitiveAccount],
    ],
    ['a line is at a contract rate', { lines: [CONTRACT_LINE, FREE_LINE] }, [ContractRate]],
    [
      'all three at once',
      { isFileAskedByDocumentType: true, lines: [SENSITIVE_LINE, CONTRACT_LINE] },
      [DocumentType, SensitiveAccount, ContractRate],
    ],
    [
      'an entry of another module is on a sensitive account',
      { origin: EJournalEntryOrigin.SourceDocument, lines: [SENSITIVE_LINE] },
      [],
    ],
    [
      'an entry of another module is at a contract rate',
      { origin: EJournalEntryOrigin.SourceDocument, lines: [CONTRACT_LINE] },
      [ContractRate],
    ],
    [
      'a payroll import, whatever asks for it (QT-82 i)',
      {
        origin: EJournalEntryOrigin.PayrollImport,
        isFileAskedByDocumentType: true,
        lines: [SENSITIVE_LINE, CONTRACT_LINE],
      },
      [],
    ],
    [
      'an entry of a file of the old books, whatever asks for it (UC 4.17)',
      {
        origin: EJournalEntryOrigin.EntryImport,
        isFileAskedByDocumentType: true,
        lines: [SENSITIVE_LINE, CONTRACT_LINE],
      },
      [],
    ],
  ])('%s', (_case, overrides, reasons) => {
    const check = compose(overrides);

    expect(findMissingAttachmentReasons(check)).toEqual(reasons);
    expect(isMissingAttachment(check)).toBe(reasons.length > 0);
    expect(isMissingAttachment({ ...check, attachedFileCount: 1 })).toBe(false);
  });
});
