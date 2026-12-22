import {
  chooseOtherCompanyDirectors,
  choosePeriodReopenRecipients,
  chooseRelockRecipients,
} from './period-recipients.rules';

const HL = 'hl';
const MD = 'md';
const directors = new Map([
  [HL, ['tgd-hl']],
  [MD, ['gd-md']],
]);
const base = { directorsByCompany: directors, rootCompanyId: HL };

describe('choosePeriodReopenRecipients (Bảng 3.1 dòng 3, QT-84 f, j)', () => {
  it('H12: the named chief accountant reopens: the CEO only', () => {
    expect(
      choosePeriodReopenRecipients({
        ...base,
        companyId: HL,
        openerId: 'ktt-hl',
        chiefAccountantId: 'ktt-hl',
      }),
    ).toEqual(['tgd-hl']);
  });

  it('H13: the CEO reopens: the CEO of the other company and the named chief accountant', () => {
    expect(
      choosePeriodReopenRecipients({
        ...base,
        companyId: HL,
        openerId: 'tgd-hl',
        chiefAccountantId: 'ktt-hl',
      }),
    ).toEqual(['gd-md', 'ktt-hl']);
  });

  it('H14: the CEO of Mindra reopens there: the CEO of Hoàn Long and the chief accountant of Mindra', () => {
    expect(
      choosePeriodReopenRecipients({
        ...base,
        companyId: MD,
        openerId: 'gd-md',
        chiefAccountantId: 'ktt-md',
      }),
    ).toEqual(['tgd-hl', 'ktt-md']);
  });

  it('H33: someone else with the cell reopens: the CEO and the named chief accountant', () => {
    expect(
      choosePeriodReopenRecipients({
        ...base,
        companyId: HL,
        openerId: 'kt-hl',
        chiefAccountantId: 'ktt-hl',
      }),
    ).toEqual(['tgd-hl', 'ktt-hl']);
  });

  it('a company without a CEO tells the root one (FIN-04 QT-35 b)', () => {
    expect(
      choosePeriodReopenRecipients({
        directorsByCompany: new Map([[HL, ['tgd-hl']]]),
        rootCompanyId: HL,
        companyId: MD,
        openerId: 'ktt-md',
        chiefAccountantId: 'ktt-md',
      }),
    ).toEqual(['tgd-hl']);
  });
});

describe('chooseRelockRecipients (Bảng 3.1 dòng 19)', () => {
  it('H13: the named chief accountant when someone else reopened', () => {
    expect(
      chooseRelockRecipients({
        ...base,
        companyId: HL,
        openerId: 'tgd-hl',
        chiefAccountantId: 'ktt-hl',
      }),
    ).toEqual(['ktt-hl']);
  });

  it('H12: nobody when the named chief accountant reopened', () => {
    expect(
      chooseRelockRecipients({
        ...base,
        companyId: HL,
        openerId: 'ktt-hl',
        chiefAccountantId: 'ktt-hl',
      }),
    ).toEqual([]);
  });

  it('E24, QT-84 j: no named chief accountant and the only CEO reopened: the CEO of the other company', () => {
    expect(
      chooseRelockRecipients({
        ...base,
        companyId: HL,
        openerId: 'tgd-hl',
        chiefAccountantId: null,
      }),
    ).toEqual(['gd-md']);
  });

  it('no named chief accountant: the other CEOs of the company, never the opener', () => {
    expect(
      chooseRelockRecipients({
        ...base,
        directorsByCompany: new Map([
          [HL, ['tgd-hl', 'tgd2-hl']],
          [MD, ['gd-md']],
        ]),
        companyId: HL,
        openerId: 'tgd-hl',
        chiefAccountantId: null,
      }),
    ).toEqual(['tgd2-hl']);
    expect(
      chooseRelockRecipients({
        ...base,
        companyId: HL,
        openerId: 'kt-hl',
        chiefAccountantId: null,
      }),
    ).toEqual(['tgd-hl']);
  });
});

describe('chooseRelockRecipients with more companies (QT-84 j)', () => {
  it('the only CEO reopened: the CEOs of one other company, not every CEO of the group', () => {
    expect(
      chooseRelockRecipients({
        directorsByCompany: new Map([
          [HL, ['tgd-hl']],
          [MD, ['gd-md']],
          ['x', ['gd-x']],
        ]),
        rootCompanyId: HL,
        companyId: HL,
        openerId: 'tgd-hl',
        chiefAccountantId: null,
      }),
    ).toEqual(['gd-md']);
  });

  it('a company without a CEO: the root one', () => {
    expect(
      chooseRelockRecipients({
        directorsByCompany: new Map([
          [HL, ['tgd-hl']],
          ['x', ['gd-x']],
        ]),
        rootCompanyId: HL,
        companyId: MD,
        openerId: 'kt-md',
        chiefAccountantId: null,
      }),
    ).toEqual(['tgd-hl']);
  });
});

describe('chooseOtherCompanyDirectors (Bảng 3.1 dòng 27, QT-84 g)', () => {
  it('H20: the CEO of the other company, never the one who confirmed', () => {
    expect(
      chooseOtherCompanyDirectors({ ...base, companyId: HL, excludedIds: ['tgd-hl'] }),
    ).toEqual(['gd-md']);
    expect(
      chooseOtherCompanyDirectors({ ...base, companyId: MD, excludedIds: ['tgd-hl'] }),
    ).toEqual([]);
  });
});
