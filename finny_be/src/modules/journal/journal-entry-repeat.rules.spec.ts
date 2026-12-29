import {
  EDocumentNumberSource,
  EExchangeRateType,
  EJournalAttachmentPurpose,
  EJournalEntryInputMode,
} from '@finny/shared';
import { IDraftContent, isSameDraft } from './journal-entry-repeat.rules';

const LINE: IDraftContent['lines'][number] = {
  pairNo: null,
  accountId: 'a-331',
  debit: 12_700_000,
  credit: 0,
  partnerId: 'p-1',
  employeeId: null,
  departmentId: null,
  expenseItemId: null,
  projectId: null,
  projectItemId: null,
  fundSourceId: null,
  dueDate: '2027-02-11',
  foreignAmount: '500.00',
  rateType: EExchangeRateType.Actual,
  description: null,
};

const FILE = {
  storedFileId: 'f-1',
  purpose: EJournalAttachmentPurpose.Evidence,
  fileCategory: null,
  note: null,
};

const DRAFT: IDraftContent = {
  postingDate: '2027-01-12',
  documentDate: '2027-01-12',
  documentTypeId: 'pkt',
  documentNumberSource: EDocumentNumberSource.System,
  documentNumber: null,
  description: 'Trả tiền nhập khẩu',
  currencyCode: 'USD',
  templateId: null,
  inputMode: EJournalEntryInputMode.Line,
  lines: [LINE, { ...LINE, accountId: 'a-1122', debit: 0, credit: 12_700_000 }],
  attachments: [FILE, { ...FILE, storedFileId: 'f-2' }],
};

describe('isSameDraft (FIN-01 mục 6 dòng 7)', () => {
  it('takes what is saved and sent alike, however the column writes it', () => {
    const sent: IDraftContent = {
      ...DRAFT,
      lines: DRAFT.lines.map((line) => ({ ...line, id: 'of-the-form', foreignAmount: '500' })),
      attachments: [...DRAFT.attachments].reverse(),
    };
    expect(isSameDraft(DRAFT, sent)).toBe(true);
  });

  it('leaves out the number the posting gave, not one that was typed', () => {
    const posted = { ...DRAFT, documentNumber: 'PKT-2027-00004' };
    expect(isSameDraft(posted, DRAFT)).toBe(true);

    const typed = { ...posted, documentNumberSource: EDocumentNumberSource.Manual };
    expect(isSameDraft(typed, { ...typed, documentNumber: 'PKT-2027-00005' })).toBe(false);
  });

  it.each<[string, Partial<IDraftContent>]>([
    ['the general part', { description: 'Trả tiền nhập khẩu tháng 1' }],
    ['a line', { lines: [{ ...LINE, dueDate: null }, ...DRAFT.lines.slice(1)] }],
    ['the order of the lines', { lines: [...DRAFT.lines].reverse() }],
    ['the files', { attachments: [FILE] }],
    [
      'what is said of a file',
      { attachments: [{ ...FILE, note: 'Bản chụp' }, ...DRAFT.attachments.slice(1)] },
    ],
  ])('tells another save by %s', (_part, change) => {
    expect(isSameDraft(DRAFT, { ...DRAFT, ...change })).toBe(false);
  });
});
