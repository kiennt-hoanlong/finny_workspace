import { EAccountDueDateSource } from '@finny/shared';
import {
  composeImportDueDate,
  IImportDueDateAsk,
  SOURCES_WITH_CREDIT_DAYS,
} from './entry-import-due-date.rules';

const { PaymentTermReceivable, PaymentTermPayable, PaymentTermManual } = EAccountDueDateSource;

const ASK: IImportDueDateAsk = {
  dueDateSource: PaymentTermPayable,
  postingDate: '2025-07-10',
  documentDate: '2025-07-05',
  terms: { receivableCreditDays: 15, payableCreditDays: 30 },
};

describe('composeImportDueDate ("Hạn thanh toán của dòng nhập bù")', () => {
  it('is worked out where FIN-02 says so, and typed on the other accounts', () => {
    expect(SOURCES_WITH_CREDIT_DAYS).toEqual([PaymentTermReceivable, PaymentTermPayable]);
    expect(SOURCES_WITH_CREDIT_DAYS).not.toContain(PaymentTermManual);
  });

  it.each([
    [PaymentTermPayable, '2025-08-09'],
    [PaymentTermReceivable, '2025-07-25'],
  ])('%s: the posting date and the days of credit of its side', (dueDateSource, dueDate) => {
    expect(composeImportDueDate({ ...ASK, dueDateSource })).toBe(dueDate);
  });

  it.each([
    ['no partner on the line', null],
    ['a partner without terms', { receivableCreditDays: null, payableCreditDays: null }],
    ['a term of no days', { receivableCreditDays: 0, payableCreditDays: 0 }],
  ])('%s: the posting date', (_case, terms) => {
    expect(composeImportDueDate({ ...ASK, terms })).toBe('2025-07-10');
  });

  it('is not before the document, which may be dated after the posting', () => {
    const late = { ...ASK, documentDate: '2025-07-20', terms: null };
    expect(composeImportDueDate(late)).toBe('2025-07-20');
    expect(composeImportDueDate({ ...ASK, documentDate: '2025-07-20' })).toBe('2025-08-09');
  });

  it('goes by the posting date alone while the document has no date', () => {
    expect(composeImportDueDate({ ...ASK, documentDate: null })).toBe('2025-08-09');
  });
});
