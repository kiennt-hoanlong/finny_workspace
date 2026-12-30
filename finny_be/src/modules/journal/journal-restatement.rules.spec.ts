import { EJournalIssueCode, EJournalIssueSeverity } from '@finny/shared';
import { composeRestatementIssue, findRestatedYear } from './journal-restatement.rules';

const RESTATED = 'Sai sót trọng yếu năm 2026: thiếu chi phí thuê văn phòng';

describe('findRestatedYear (UC 4.4, "Sai sót trọng yếu")', () => {
  it.each([
    ['as the spec writes it', RESTATED, ['4211', '331']],
    ['typed in small letters, with a space too many', ' sai sót trọng yếu  năm 2026', ['4211']],
    ['with its marks apart, as some keyboards send them', RESTATED.normalize('NFD'), ['4211']],
    ['through an account below 4211', RESTATED, ['331', '42111']],
  ])('is the year of the error: %s', (_case, description, accountCodes) => {
    expect(findRestatedYear({ description, accountCodes })).toBe(2026);
  });

  it.each([
    ['that moves 4212 to 4211 on 01/01', 'Kết chuyển lãi năm 2026', ['4212', '4211']],
    ['with no line on 4211', RESTATED, ['4212', '6427']],
    ['that says it further on', `Bổ sung: ${RESTATED}`, ['4211']],
    ['that names no year', 'Sai sót trọng yếu năm trước', ['4211']],
    ['with a number longer than a year', 'Sai sót trọng yếu năm 20261', ['4211']],
  ])('is none of an entry %s', (_case, description, accountCodes) => {
    expect(findRestatedYear({ description, accountCodes })).toBeNull();
  });
});

describe('composeRestatementIssue (6i)', () => {
  it('is about the entry as a whole, and does not refuse a draft', () => {
    expect(composeRestatementIssue(2027)).toEqual({
      code: EJournalIssueCode.RestatedYearNotIssued,
      severity: EJournalIssueSeverity.Warning,
      params: { fiscalYear: 2027 },
    });
  });
});
