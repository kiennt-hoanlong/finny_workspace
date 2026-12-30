import {
  ECashFlowIndicatorSource,
  EDocumentNumberSource,
  EExchangeRateType,
  EJournalAttachmentPurpose,
  EJournalEntryInputMode,
  EJournalEntryStatus,
} from '@finny/shared';

import { journalEntryCopyFixture, journalEntryFixture } from '@/test-utils';

import { toAttachmentFiles, toEntryFormValues, toSavedEntryFormValues } from './entry-source';

const RENT = { id: 'acc-6427', code: '6427', name: 'Chi phí dịch vụ mua ngoài' };
const PAYABLE = { id: 'acc-331', code: '331', name: 'Phải trả người bán' };
const PARTNER = { id: 'p-1', code: 'DT00150', name: 'Sông Hồng' };
const [firstLine, secondLine] = journalEntryCopyFixture.lines;

describe('toEntryFormValues', () => {
  it('fills the rows of "Từng dòng", an empty cell on the side a line is not of', () => {
    const values = toEntryFormValues(journalEntryCopyFixture);

    expect(values).toMatchObject({
      postingDate: '2027-02-12',
      documentNumberSource: 'SYSTEM',
      documentNumber: '',
      inputMode: EJournalEntryInputMode.Line,
    });
    expect(
      values.lines.map(({ account, debit, credit }) => [account?.code, debit, credit]),
    ).toEqual([
      ['6427', 30_000_000, null],
      ['1121', null, 30_000_000],
    ]);
    expect(values.pairs).toHaveLength(1);
  });

  it('keeps the project and the sub-item of a line', () => {
    if (!firstLine) throw new Error('the fixture has two lines');
    const project = { id: 'pj-ocean', code: 'DA001', name: 'Ocean Park' };
    const projectItem = { id: 'pji-1', code: 'HM01', name: 'Thiết kế' };
    const values = toEntryFormValues({
      ...journalEntryCopyFixture,
      lines: [{ ...firstLine, project, projectItem }],
    });

    expect(values.lines[0]).toMatchObject({ project, projectItem });
  });

  it('keeps the two amounts and the rate type of a line in a foreign currency', () => {
    if (!firstLine || !secondLine) throw new Error('the fixture has two lines');
    const values = toEntryFormValues({
      ...journalEntryCopyFixture,
      currencyCode: 'USD',
      lines: [
        firstLine,
        {
          ...secondLine,
          foreignAmount: '1200.50',
          lineExchangeRate: '24989.587672',
          rateType: EExchangeRateType.Book,
        },
      ],
    });

    expect(values.lines[0]).toMatchObject({ rateType: null, foreignAmount: null });
    expect(values.lines[1]).toMatchObject({
      credit: 30_000_000,
      foreignAmount: '1200.5',
      rateType: EExchangeRateType.Book,
      // As it was saved: the form does not pick another.
      isRateTypeChosen: true,
    });
  });

  it('lets the form pick the rate type of a foreign line saved without one', () => {
    if (!firstLine) throw new Error('the fixture has two lines');
    const values = toEntryFormValues({
      ...journalEntryCopyFixture,
      currencyCode: 'USD',
      lines: [{ ...firstLine, foreignAmount: '0.00' }],
    });

    expect(values.lines[0]).toMatchObject({
      foreignAmount: '0',
      rateType: EExchangeRateType.Actual,
      isRateTypeChosen: false,
    });
  });

  it('marks the boxes a copy leaves empty as out of use, by line', () => {
    if (!firstLine || !secondLine) throw new Error('the fixture has two lines');
    const values = toEntryFormValues({
      ...journalEntryCopyFixture,
      documentType: null,
      lines: [{ ...secondLine, account: null }, firstLine],
      clearedFields: [
        { lineNo: null, field: 'documentTypeId' },
        { lineNo: 1, field: 'projectId' },
        { lineNo: 1, field: 'projectItemId' },
        { lineNo: 2, field: 'fundSourceId' },
        { lineNo: 2, field: 'accountId' },
      ],
    });

    expect(values.isTypeStopped).toBe(true);
    // The sub-item is of the project to choose first.
    expect(values.lines.map(({ stoppedRefs }) => stoppedRefs)).toEqual([
      ['project'],
      ['account', 'fundSource'],
    ]);
  });

  it('makes one row of "Cặp Nợ Có" of the two lines of each pairNo, with their ids', () => {
    if (!firstLine || !secondLine) throw new Error('the fixture has two lines');
    const values = toEntryFormValues({
      ...journalEntryCopyFixture,
      inputMode: EJournalEntryInputMode.Pair,
      lines: [
        { ...secondLine, id: 'l-2', lineNo: 2, pairNo: 1, account: PAYABLE, partner: PARTNER },
        { ...firstLine, id: 'l-1', lineNo: 1, pairNo: 1, account: RENT, description: 'Thuê' },
      ],
    });

    expect(values.pairs).toEqual([
      expect.objectContaining({
        debitLineId: 'l-1',
        creditLineId: 'l-2',
        debitAccount: RENT,
        creditAccount: PAYABLE,
        amount: 30_000_000,
        description: 'Thuê',
        credit: expect.objectContaining({ partner: PARTNER }),
      }),
    ]);
    expect(values.lines).toHaveLength(2);
  });
});

describe('toSavedEntryFormValues', () => {
  it('keeps the number the user typed on a draft, and leaves the expected one to the server', () => {
    const typed = toSavedEntryFormValues({
      ...journalEntryFixture,
      documentNumberSource: EDocumentNumberSource.Manual,
      documentNumber: 'PKT-TAY-01',
    });
    const numbered = toSavedEntryFormValues(journalEntryFixture);

    expect(typed).toMatchObject({
      documentNumberSource: EDocumentNumberSource.Manual,
      documentNumber: 'PKT-TAY-01',
    });
    expect(numbered).toMatchObject({
      documentNumberSource: EDocumentNumberSource.System,
      documentNumber: '',
    });
    expect(numbered.lines.map(({ id }) => id)).toEqual(['jl-1', 'jl-2']);
  });

  it('brings back the indicators the author of a draft chose, on the line of each (field 18)', () => {
    const [cashLine] = journalEntryFixture.cashFlowLines;
    if (!cashLine) throw new Error('the fixture has a cash line');
    const { Accountant } = ECashFlowIndicatorSource;
    const chosen = {
      ...journalEntryFixture,
      cashFlowLines: [cashLine, { ...cashLine, id: 'cf-2', groupNo: 2, source: Accountant }],
    };
    const { contraAccountText, indicator } = cashLine;

    const draft = toSavedEntryFormValues(chosen);
    expect(draft.lines.map(({ cashFlowChoices }) => cashFlowChoices)).toEqual([
      [],
      [{ groupNo: 2, contraAccountText, indicator }],
    ]);
    expect(draft.chosenCashFlowLineIds).toBeNull();

    // An amendment changes none of them: it only says nothing of their line.
    const posted = toSavedEntryFormValues({ ...chosen, status: EJournalEntryStatus.Posted });
    expect(posted.lines.flatMap(({ cashFlowChoices }) => cashFlowChoices)).toEqual([]);
    expect(posted.chosenCashFlowLineIds).toEqual(['jl-2']);
  });

  it('keeps what the server says of each line, to tell what became of its catalogues since', () => {
    const lines = journalEntryFixture.lines.map((line) =>
      line.expenseItem
        ? { ...line, isDeductible: false }
        : { ...line, dueDate: '2027-02-11', account: PAYABLE },
    );
    const savedOf = (status: EJournalEntryStatus) =>
      toSavedEntryFormValues({ ...journalEntryFixture, status, lines }).lines.map(
        ({ saved }) => saved,
      );
    const cost = { dueAccountId: null, costItemId: 'ei-rent', isDeductible: false };
    const debt = { costItemId: null, isDeductible: null };

    expect(savedOf(EJournalEntryStatus.Posted)).toEqual([
      cost,
      { ...debt, dueAccountId: PAYABLE.id },
    ]);
    // A draft has to choose another account once its own takes no line.
    expect(savedOf(EJournalEntryStatus.Draft)).toEqual([cost, { ...debt, dueAccountId: null }]);
  });

  it('keeps the due date of each line, typed by line or as a pair', () => {
    const [debitDue, creditDue] = ['2027-06-30', '2027-02-11'];
    const lines = journalEntryFixture.lines.map((line, index) => ({
      ...line,
      pairNo: 1,
      dueDate: index === 0 ? debitDue : creditDue,
    }));
    const byLine = toSavedEntryFormValues({ ...journalEntryFixture, lines });
    const byPair = toSavedEntryFormValues({
      ...journalEntryFixture,
      inputMode: EJournalEntryInputMode.Pair,
      lines,
    });

    expect(byLine.lines.map(({ dueDate }) => dueDate)).toEqual([debitDue, creditDue]);
    expect(byPair.pairs).toEqual([
      expect.objectContaining({
        debit: expect.objectContaining({ dueDate: debitDue }),
        credit: expect.objectContaining({ dueDate: creditDue }),
      }),
    ]);
  });

  it('keeps the number the system gave a posted entry, and its files (UF-2, sửa thẳng)', () => {
    const posted = {
      ...journalEntryFixture,
      status: EJournalEntryStatus.Posted,
      documentNumber: 'PKT-2027-00007',
      attachments: [
        {
          id: 'at-1',
          storedFileId: 'sf-1',
          fileName: 'hoa-don.pdf',
          byteSize: 2048,
          purpose: EJournalAttachmentPurpose.Evidence,
          fileCategory: null,
          note: null,
          attachedBy: { id: 'u-1', name: 'Kế toán trưởng' },
          attachedAt: '2027-01-12T03:00:00.000Z',
          version: 1,
        },
      ],
    };

    expect(toSavedEntryFormValues(posted)).toMatchObject({
      documentNumberSource: EDocumentNumberSource.System,
      documentNumber: 'PKT-2027-00007',
    });
    expect(toAttachmentFiles(posted)).toEqual([
      { storedFileId: 'sf-1', fileName: 'hoa-don.pdf', byteSize: 2048 },
    ]);
  });
});
