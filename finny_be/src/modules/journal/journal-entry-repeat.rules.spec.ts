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
    ['the order of the lines', { lines: [...DRAFT.lines].reverse() }],
    ['a line taken off', { lines: DRAFT.lines.slice(1) }],
    ['a file taken off', { attachments: [FILE] }],
  ])('tells another save by %s', (_part, change) => {
    expect(isSameDraft(DRAFT, { ...DRAFT, ...change })).toBe(false);
  });

  // Every box of the form with another value: one that is not compared would be a change lost,
  // and told as saved.
  it.each(
    Object.entries({
      postingDate: '2027-01-13',
      documentDate: null,
      documentTypeId: 'pc',
      documentNumberSource: EDocumentNumberSource.System,
      documentNumber: 'PKT-2027-00005',
      description: 'Trả tiền nhập khẩu tháng 1',
      currencyCode: 'VND',
      templateId: 't-1',
      inputMode: EJournalEntryInputMode.Pair,
    } satisfies Omit<IDraftContent, 'lines' | 'attachments'>),
  )('tells another save by %s', (box, value) => {
    const typed: IDraftContent = {
      ...DRAFT,
      documentNumberSource: EDocumentNumberSource.Manual,
      documentNumber: 'PKT-2027-00004',
    };
    expect(isSameDraft(typed, { ...typed })).toBe(true);
    expect(isSameDraft(typed, { ...typed, [box]: value })).toBe(false);
  });

  it.each(
    Object.entries({
      pairNo: 1,
      accountId: 'a-131',
      debit: 12_700_001,
      credit: 1,
      partnerId: 'p-2',
      employeeId: 'e-1',
      departmentId: 'd-1',
      expenseItemId: 'i-1',
      projectId: 'j-1',
      projectItemId: 's-1',
      fundSourceId: 'f-1',
      dueDate: null,
      foreignAmount: '500.01',
      rateType: EExchangeRateType.Book,
      description: 'Đợt 1',
    } satisfies IDraftContent['lines'][number]),
  )('tells another save by %s of a line', (box, value) => {
    const lines = [{ ...LINE, [box]: value }, ...DRAFT.lines.slice(1)];
    expect(isSameDraft(DRAFT, { ...DRAFT, lines })).toBe(false);
  });

  it.each(
    Object.entries({
      storedFileId: 'f-3',
      purpose: EJournalAttachmentPurpose.ReversalBasis,
      fileCategory: 'Hợp đồng',
      note: 'Bản chụp',
    } satisfies IDraftContent['attachments'][number]),
  )('tells another save by %s of a file', (box, value) => {
    const attachments = [{ ...FILE, [box]: value }, ...DRAFT.attachments.slice(1)];
    expect(isSameDraft(DRAFT, { ...DRAFT, attachments })).toBe(false);
  });
});
