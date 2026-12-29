import {
  EApiErrorCode,
  ECompanyRole,
  EEmployeeStatus,
  EEmployeeWarning,
  EResignationReminder,
  EPayrollRequestHint,
} from '@finny/shared';
import {
  checkCodeCharacters,
  checkDeletion,
  checkEmployeeFields,
  checkHireDate,
  checkLinkChange,
  checkRehire,
  checkResignation,
  composeEmployeeCaller,
  computeEmployeeActions,
  computePayrollRequestHint,
  IEmployeeFieldsInput,
  IEmployeeState,
  ILinkState,
  isLifecycleActionAllowed,
  listResignationReminders,
  TLifecycleAction,
} from './employee.rules';

const TODAY = '2027-01-18';

const valid: IEmployeeFieldsInput = {
  code: 'NV020',
  fullName: 'Nguyễn Văn A',
  userId: null,
  departmentId: 'dep-1',
  citizenId: '001190012345',
  personalTaxCode: '8123456789',
  socialInsuranceNo: '0123456789',
  hireDate: '2027-01-05',
};

const codesOf = (errors: { field: string; code: string }[]): string[] =>
  errors.map(({ field, code }) => `${field}:${code}`);

describe('checkCodeCharacters (UC 4.8, 5b, MSG-CHUNG-19)', () => {
  it.each(['NV99', 'nv-0_1.A', ''])('takes "%s": a blank code is a missing field', (code) => {
    expect(checkCodeCharacters(code)).toEqual([]);
  });

  it.each(['NV 99', 'NVĐ9', 'NV/9'])('refuses "%s" (R102)', (code) => {
    expect(codesOf(checkCodeCharacters(code))).toEqual(['code:EMPLOYEE_CODE_INVALID']);
  });
});

describe('checkHireDate (UC 4.8, 5m)', () => {
  it('refuses a hire date after the last working day and names that day (R107)', () => {
    expect(checkHireDate('2027-01-21', '2027-01-20', TODAY)).toEqual([
      { field: 'hireDate', code: 'HIRE_AFTER_RESIGNATION', mentions: ['2027-01-20'] },
    ]);
  });

  it.each([
    ['the last working day itself', '2027-01-20', '2027-01-20'],
    ['no hire date', null, '2027-01-20'],
    ['no last working day', '2027-01-21', null],
    ['a year refused by 5k already', '2099-01-21', '2027-01-20'],
  ])('says nothing of %s (E107)', (_case, hired, resigned) => {
    expect(checkHireDate(hired, resigned, TODAY)).toEqual([]);
  });
});

describe('checkEmployeeFields (UC 4.8, 5a, 5e, 5g, 5k)', () => {
  const all = (): boolean => true;

  it('accepts a complete record', () => {
    expect(checkEmployeeFields(valid, all, TODAY)).toEqual([]);
  });

  it('reports every missing required field at once (R04)', () => {
    const errors = checkEmployeeFields(
      { ...valid, code: ' ', fullName: '', departmentId: '', citizenId: null },
      all,
      TODAY,
    );

    expect(codesOf(errors)).toEqual([
      'code:FIELD_REQUIRED',
      'fullName:FIELD_REQUIRED',
      'departmentId:FIELD_REQUIRED',
      'citizenId:FIELD_REQUIRED',
    ]);
  });

  it('does not ask for the citizen id when the record may go without, but checks one typed', () => {
    const withoutId = { isCitizenIdRequired: false };

    expect(checkEmployeeFields({ ...valid, citizenId: null }, all, TODAY, withoutId)).toEqual([]);
    expect(
      codesOf(checkEmployeeFields({ ...valid, citizenId: '12345' }, all, TODAY, withoutId)),
    ).toEqual(['citizenId:CITIZEN_ID_INVALID']);
  });

  it('does not ask for a name when an account is linked: it comes from the account (QT-21l)', () => {
    expect(checkEmployeeFields({ ...valid, fullName: '', userId: 'u-1' }, all, TODAY)).toEqual([]);
  });

  it('checks the format of each personal number (R10)', () => {
    const errors = checkEmployeeFields(
      {
        ...valid,
        citizenId: '00119001234',
        socialInsuranceNo: '012345678',
        personalTaxCode: '81234567890',
      },
      all,
      TODAY,
    );

    expect(codesOf(errors)).toEqual([
      'citizenId:CITIZEN_ID_INVALID',
      'personalTaxCode:PERSONAL_TAX_CODE_INVALID',
      'socialInsuranceNo:SOCIAL_INSURANCE_NO_INVALID',
    ]);
  });

  it('accepts a 12-digit tax code: the citizen id serves as one since 2025', () => {
    expect(checkEmployeeFields({ ...valid, personalTaxCode: '001190012345' }, all, TODAY)).toEqual(
      [],
    );
  });

  it('refuses a hire date before 2000 or after next year, and takes both bounds (E14)', () => {
    expect(codesOf(checkEmployeeFields({ ...valid, hireDate: '1999-12-31' }, all, TODAY))).toEqual([
      'hireDate:EMPLOYEE_DATE_YEAR_INVALID',
    ]);
    expect(codesOf(checkEmployeeFields({ ...valid, hireDate: '2029-01-01' }, all, TODAY))).toEqual([
      'hireDate:EMPLOYEE_DATE_YEAR_INVALID',
    ]);
    expect(checkEmployeeFields({ ...valid, hireDate: '2000-01-01' }, all, TODAY)).toEqual([]);
    expect(checkEmployeeFields({ ...valid, hireDate: '2028-12-31' }, all, TODAY)).toEqual([]);
  });

  it('only checks the fields it is told to: an edit checks what changed (QT-22)', () => {
    const errors = checkEmployeeFields(
      { ...valid, citizenId: '123', hireDate: '1990-01-01' },
      (field) => field === 'fullName',
      TODAY,
    );

    expect(errors).toEqual([]);
  });
});

describe('checkLinkChange (5i, QT-43.7)', () => {
  const free: ILinkState = {
    status: EEmployeeStatus.Active,
    resignationDate: null,
    isLinked: true,
    isAccountOpen: true,
    hasPayrollAccount: false,
    hasPayrollRequest: false,
    hasPendingRequest: false,
    rolesOnLastRecord: [],
    isHrHead: false,
  };
  const resigned: ILinkState = {
    ...free,
    status: EEmployeeStatus.Resigned,
    resignationDate: '2027-01-20',
    isAccountOpen: false,
  };
  const codeOf = (state: ILinkState) => checkLinkChange(state)?.code ?? null;

  it('lets a working record without anything pending link, change or drop its account', () => {
    expect(checkLinkChange(free)).toBeNull();
    expect(checkLinkChange({ ...free, isLinked: false, isAccountOpen: false })).toBeNull();
  });

  it('lets a resigned record with a locked account and no payroll data change it', () => {
    expect(checkLinkChange(resigned)).toBeNull();
  });

  it('names the resignation date, on a first link as well (reason 1, QT-43.7 a)', () => {
    const refusal = {
      field: 'userId',
      code: EApiErrorCode.EmployeeLinkHasResignation,
      mentions: ['2027-01-20'],
    };
    const leaving = { ...free, resignationDate: '2027-01-20' };

    expect(checkLinkChange(leaving)).toEqual(refusal);
    expect(checkLinkChange({ ...leaving, isLinked: false, isAccountOpen: false })).toEqual(refusal);
  });

  it('names the roles that need the last working record (reason 7, QT-43.7 h)', () => {
    expect(checkLinkChange({ ...free, rolesOnLastRecord: ['Kế toán', 'Kế toán trưởng'] })).toEqual({
      field: 'userId',
      code: EApiErrorCode.EmployeeLinkLastWorkingRecord,
      mentions: ['Kế toán', 'Kế toán trưởng'],
    });
  });

  it('gives the first reason only, in the order (1) to (8) of 5i', () => {
    const everyWorking = {
      ...free,
      resignationDate: '2027-01-20',
      hasPayrollAccount: true,
      hasPayrollRequest: true,
      hasPendingRequest: true,
      rolesOnLastRecord: ['Nhân sự'],
      isHrHead: true,
    };
    expect(
      [
        everyWorking,
        { ...everyWorking, resignationDate: null },
        { ...everyWorking, resignationDate: null, hasPendingRequest: false },
        {
          ...everyWorking,
          resignationDate: null,
          hasPendingRequest: false,
          rolesOnLastRecord: [],
        },
      ].map(codeOf),
    ).toEqual([
      EApiErrorCode.EmployeeLinkHasResignation,
      EApiErrorCode.EmployeeLinkHasPendingRequest,
      EApiErrorCode.EmployeeLinkLastWorkingRecord,
      EApiErrorCode.EmployeeLinkHrHead,
    ]);

    const everyResigned = {
      ...resigned,
      isAccountOpen: true,
      hasPayrollAccount: true,
      hasPayrollRequest: true,
      hasPendingRequest: true,
      isHrHead: true,
    };
    expect(
      [
        { ...everyResigned, isLinked: false },
        everyResigned,
        { ...everyResigned, isAccountOpen: false },
        { ...everyResigned, isAccountOpen: false, hasPayrollAccount: false },
        { ...resigned, isHrHead: true },
      ].map(codeOf),
    ).toEqual([
      EApiErrorCode.EmployeeLinkResignedUnlinked,
      EApiErrorCode.EmployeeLinkAccountOpen,
      EApiErrorCode.EmployeeLinkHasPayroll,
      EApiErrorCode.EmployeeLinkHasPayrollRequest,
      EApiErrorCode.EmployeeLinkHrHead,
    ]);
  });
});

describe('checkDeletion (X1a to X1f, QT-23.2)', () => {
  const unused = {
    hasEntries: false,
    hasPayrollAccount: false,
    hasPayrollRequests: false,
    managedCodes: [],
    headedDepartments: [],
    isLinked: false,
  };

  it('lets a record nothing uses go', () => {
    expect(checkDeletion(unused)).toEqual([]);
  });

  it('lists every reason at once, in the order X1a to X1f (R26, R127)', () => {
    const errors = checkDeletion({
      hasEntries: true,
      hasPayrollAccount: true,
      hasPayrollRequests: true,
      managedCodes: ['NV012', 'NV013'],
      headedDepartments: ['Bộ phận QC'],
      isLinked: true,
    });

    expect(errors.map(({ code, mentions }) => [code, mentions])).toEqual([
      [EApiErrorCode.EmployeeHasEntries, []],
      [EApiErrorCode.EmployeeHasPayrollAccount, []],
      [EApiErrorCode.EmployeeHasPayrollRequests, []],
      [EApiErrorCode.EmployeeIsManager, ['NV012', 'NV013']],
      [EApiErrorCode.EmployeeIsDepartmentHead, ['Bộ phận QC']],
      [EApiErrorCode.EmployeeIsLinked, []],
    ]);
  });

  it('refuses a linked record that nothing else uses (X1f)', () => {
    expect(checkDeletion({ ...unused, isLinked: true }).map(({ code }) => code)).toEqual([
      EApiErrorCode.EmployeeIsLinked,
    ]);
  });
});

describe('checkResignation (N1a, N1c, step 3, 5k)', () => {
  const record = {
    code: 'NV012',
    hireDate: '2027-01-05',
    linkedUserName: 'Trưởng bộ phận QC',
    reminders: [],
  };
  const reminders = listResignationReminders({
    companyName: 'Mindra',
    hasAdvance: true,
    headedDepartments: ['Bộ phận QC'],
    isLastAdministrator: true,
    isLastCeo: true,
  });

  it('saves a future last working day without asking anything (H24)', () => {
    expect(
      checkResignation({ ...record, date: '2027-01-20', today: TODAY, acknowledged: [] }),
    ).toEqual({
      errors: [],
      warning: null,
    });
  });

  it('refuses a day before the hire date (N1a)', () => {
    expect(
      codesOf(
        checkResignation({ ...record, date: '2027-01-04', today: TODAY, acknowledged: [] }).errors,
      ),
    ).toEqual(['date:RESIGNATION_BEFORE_HIRE']);
  });

  it('refuses a year out of range (5k)', () => {
    expect(
      codesOf(
        checkResignation({
          ...record,
          hireDate: null,
          date: '1999-12-31',
          today: TODAY,
          acknowledged: [],
        }).errors,
      ),
    ).toEqual(['date:EMPLOYEE_DATE_YEAR_INVALID']);
  });

  it('asks before a day more than 90 days from today, either way, and not at 90 (E08)', () => {
    expect(
      checkResignation({ ...record, date: '2027-04-19', today: TODAY, acknowledged: [] }).warning,
    ).toEqual({ code: EEmployeeWarning.ResignationDateFar, mentions: ['2027-04-19'] });
    expect(
      checkResignation({ ...record, date: '2027-04-18', today: TODAY, acknowledged: [] }).warning,
    ).toBeNull();
    expect(
      checkResignation({
        ...record,
        date: '2027-04-19',
        today: TODAY,
        acknowledged: [EEmployeeWarning.ResignationDateFar],
      }).warning,
    ).toBeNull();
  });

  it('asks before today or a past day: the record turns resigned at 00:00 tomorrow (H25)', () => {
    expect(
      checkResignation({ ...record, date: TODAY, today: TODAY, acknowledged: [] }).warning,
    ).toEqual({
      code: EEmployeeWarning.ResignationTakesEffect,
      mentions: ['NV012', '2027-01-19', 'Trưởng bộ phận QC'],
    });
    expect(
      checkResignation({
        ...record,
        linkedUserName: null,
        date: '2027-01-10',
        today: TODAY,
        acknowledged: [],
      }).warning,
    ).toEqual({ code: EEmployeeWarning.ResignationTakesEffect, mentions: ['NV012', '2027-01-19'] });
  });

  it('asks the far-date question first, then the one about today', () => {
    const far = checkResignation({
      ...record,
      hireDate: '2026-01-01',
      date: '2026-09-01',
      today: TODAY,
      acknowledged: [],
    });
    expect(far.warning?.code).toBe(EEmployeeWarning.ResignationDateFar);

    const next = checkResignation({
      ...record,
      hireDate: '2026-01-01',
      date: '2026-09-01',
      today: TODAY,
      acknowledged: [EEmployeeWarning.ResignationDateFar],
    });
    expect(next.warning?.code).toBe(EEmployeeWarning.ResignationTakesEffect);
  });

  it('lists every reminder of step 2 at once, in its order (H141)', () => {
    expect(reminders).toEqual([
      { code: EResignationReminder.AdvanceOutstanding, mentions: [] },
      { code: EResignationReminder.DepartmentHead, mentions: ['Bộ phận QC'] },
      { code: EResignationReminder.LastAdministrator, mentions: ['Mindra'] },
      { code: EResignationReminder.LastCeo, mentions: ['Mindra'] },
    ]);
    expect(
      listResignationReminders({
        companyName: 'Mindra',
        hasAdvance: false,
        headedDepartments: [],
        isLastAdministrator: false,
        isLastCeo: false,
      }),
    ).toEqual([]);
  });

  it('asks the far date, then the reminders, then the one about today, one at a time (H142)', () => {
    const accepted: EEmployeeWarning[] = [];
    const asked: (EEmployeeWarning | undefined)[] = [];
    for (let step = 0; step < 4; step += 1) {
      const { warning } = checkResignation({
        ...record,
        hireDate: '2026-01-01',
        reminders,
        date: '2026-09-01',
        today: TODAY,
        acknowledged: accepted,
      });
      asked.push(warning?.code);
      if (warning) {
        accepted.push(warning.code);
      }
    }

    expect(asked).toEqual([
      EEmployeeWarning.ResignationDateFar,
      EEmployeeWarning.ResignationReminders,
      EEmployeeWarning.ResignationTakesEffect,
      undefined,
    ]);
  });

  it('reminds before a future day too (H140)', () => {
    expect(
      checkResignation({
        ...record,
        reminders,
        date: '2027-01-20',
        today: TODAY,
        acknowledged: [],
      }).warning,
    ).toEqual({ code: EEmployeeWarning.ResignationReminders, mentions: [], details: reminders });
  });

  it.each([
    ['5k', '1999-12-31', EApiErrorCode.EmployeeDateYearInvalid],
    ['N1a', '2027-01-04', EApiErrorCode.ResignationBeforeHire],
  ])('refuses a date by %s before it asks anything (R140)', (_step, date, code) => {
    const check = checkResignation({
      ...record,
      reminders,
      date,
      today: TODAY,
      acknowledged: [],
    });

    expect(codesOf(check.errors)).toEqual([`date:${code}`]);
    expect(check.warning).toBeNull();
  });
});

describe('checkRehire (L1a, QT-23.4a, QT-21b f)', () => {
  const resigned = {
    code: 'NV012',
    resignationDate: '2027-01-20',
    isErased: false,
    acknowledged: [],
  };

  it('takes a day after the resignation date, now or later', () => {
    expect(
      checkRehire({
        ...resigned,
        date: '2027-03-01',
        isResignationMistaken: false,
        citizenId: null,
        today: TODAY,
      }),
    ).toEqual({
      errors: [],
      warning: null,
      isImmediate: false,
    });
    expect(
      checkRehire({
        ...resigned,
        date: '2027-01-21',
        isResignationMistaken: false,
        citizenId: null,
        today: '2027-02-01',
      }).isImmediate,
    ).toBe(true);
  });

  it('asks before a day that is today or past, and not before a later one (H143, E141)', () => {
    const ask = (date: string, acknowledged: EEmployeeWarning[] = []) =>
      checkRehire({
        ...resigned,
        date,
        isResignationMistaken: false,
        citizenId: null,
        today: '2027-02-01',
        acknowledged,
      }).warning;
    const question = { code: EEmployeeWarning.RehireTakesEffect, mentions: ['NV012'] };

    expect(ask('2027-02-01')).toEqual(question);
    expect(ask('2027-01-21')).toEqual(question);
    expect(ask('2027-02-02')).toBeNull();
    expect(ask('2027-02-01', [EEmployeeWarning.RehireTakesEffect])).toBeNull();
    // L1a comes first: nothing is asked about a day that is refused.
    expect(ask('2027-01-20')).toBeNull();
  });

  it('refuses the resignation date itself or a day before it (R25)', () => {
    expect(
      codesOf(
        checkRehire({
          ...resigned,
          date: '2027-01-20',
          isResignationMistaken: false,
          citizenId: null,
          today: TODAY,
        }).errors,
      ),
    ).toEqual(['date:REHIRE_NOT_AFTER_RESIGNATION']);
  });

  it('wants a date unless the resignation was a mistake, which takes effect at once (H30)', () => {
    expect(
      codesOf(
        checkRehire({
          ...resigned,
          date: null,
          isResignationMistaken: false,
          citizenId: null,
          today: TODAY,
        }).errors,
      ),
    ).toEqual(['date:FIELD_REQUIRED']);
    expect(
      checkRehire({
        ...resigned,
        date: null,
        isResignationMistaken: true,
        citizenId: null,
        today: TODAY,
      }),
    ).toEqual({
      errors: [],
      warning: {
        code: EEmployeeWarning.ResignationMistaken,
        mentions: ['NV012', '2027-01-20'],
      },
      isImmediate: true,
    });
  });

  it('asks for the citizen id again when the numbers were erased (E16)', () => {
    expect(
      codesOf(
        checkRehire({
          ...resigned,
          isErased: true,
          date: null,
          isResignationMistaken: true,
          citizenId: null,
          today: TODAY,
        }).errors,
      ),
    ).toEqual(['citizenId:FIELD_REQUIRED']);
    expect(
      checkRehire({
        ...resigned,
        isErased: true,
        date: null,
        isResignationMistaken: true,
        citizenId: '001190012345',
        today: TODAY,
      }).errors,
    ).toEqual([]);
  });
});

describe('computeEmployeeActions (2a, 2b, N1b, N4a, L1b, L3a, Đ1a)', () => {
  const hr = {
    canCreate: true,
    canWrite: true,
    canDelete: true,
    canReveal: true,
    canOpenDocuments: true,
    callerId: 'hr-1',
  };
  const viewer = {
    canCreate: false,
    canWrite: false,
    canDelete: false,
    canReveal: false,
    canOpenDocuments: false,
    callerId: 'admin-1',
  };
  const working = {
    status: EEmployeeStatus.Active,
    resignationDate: null,
    rehireDate: null,
  };

  it('gives a viewer no write button (R01)', () => {
    expect(computeEmployeeActions(viewer, working)).toEqual({
      canEdit: false,
      canDelete: false,
      canRecordResignation: false,
      canChangeResignation: false,
      canRehire: false,
      canChangeRehire: false,
      canReveal: false,
      canOpenDocuments: false,
    });
  });

  it('offers HR the resignation on a working record without a date', () => {
    const actions = computeEmployeeActions(hr, working);

    expect(actions).toMatchObject({
      canEdit: true,
      canDelete: true,
      canRecordResignation: true,
      canChangeResignation: false,
      canRehire: false,
    });
  });

  it('swaps it for change and cancel once a date is recorded (N1b)', () => {
    expect(computeEmployeeActions(hr, { ...working, resignationDate: '2027-01-20' })).toMatchObject(
      {
        canRecordResignation: false,
        canChangeResignation: true,
      },
    );
  });

  it('offers a return to work on a resigned record, then change and cancel of it (N4a, L1b)', () => {
    const resigned = {
      ...working,
      status: EEmployeeStatus.Resigned,
      resignationDate: '2027-01-20',
    };

    expect(computeEmployeeActions(hr, resigned)).toMatchObject({
      canChangeResignation: false,
      canRehire: true,
      canChangeRehire: false,
    });
    expect(computeEmployeeActions(hr, { ...resigned, rehireDate: '2027-03-01' })).toMatchObject({
      canRehire: false,
      canChangeRehire: true,
    });
  });

  it('offers nobody a payroll request button, HR included (2b, TASK-1353)', () => {
    expect(Object.keys(computeEmployeeActions(hr, working)).sort()).toEqual([
      'canChangeRehire',
      'canChangeResignation',
      'canDelete',
      'canEdit',
      'canOpenDocuments',
      'canRecordResignation',
      'canRehire',
      'canReveal',
    ]);
  });
});

describe('computePayrollRequestHint (2b, QT-44.2 i)', () => {
  const { Active, Resigned } = EEmployeeStatus;

  it('explains a working record no account is linked to', () => {
    expect(computePayrollRequestHint({ status: Active, isLinked: false, canSignIn: false })).toBe(
      EPayrollRequestHint.NotLinked,
    );
  });

  it('explains a resigned record nobody can sign in for: not linked, or a locked account', () => {
    expect(computePayrollRequestHint({ status: Resigned, isLinked: false, canSignIn: false })).toBe(
      EPayrollRequestHint.ResignedNoLogin,
    );
    expect(computePayrollRequestHint({ status: Resigned, isLinked: true, canSignIn: false })).toBe(
      EPayrollRequestHint.ResignedNoLogin,
    );
  });

  it('says nothing when the owner can send a request themselves', () => {
    expect(
      computePayrollRequestHint({ status: Active, isLinked: true, canSignIn: true }),
    ).toBeNull();
    expect(
      computePayrollRequestHint({ status: Resigned, isLinked: true, canSignIn: true }),
    ).toBeNull();
  });
});

describe('composeEmployeeCaller (QT-23.1, QT-31.6, QT-21a d g, QT-44.2 g)', () => {
  const base = {
    callerId: 'u-1',
    roles: [ECompanyRole.Hr],
    held: ['FIN-01-HR.view', 'FIN-01-HR.create', 'FIN-01-HR.update', 'FIN-01-HR.delete'],
    isAdministrator: false,
    isCompanyActive: true,
  };

  it('lets HR with the cells write, delete, reveal and open documents', () => {
    expect(composeEmployeeCaller(base)).toEqual({
      callerId: 'u-1',
      canCreate: true,
      canWrite: true,
      canDelete: true,
      canReveal: true,
      canOpenDocuments: true,
    });
  });

  it('gives a cell without the HR role no write (R02)', () => {
    expect(composeEmployeeCaller({ ...base, roles: [ECompanyRole.Accountant] })).toMatchObject({
      canCreate: false,
      canWrite: false,
      canDelete: false,
      canReveal: false,
    });
  });

  it('lets the chief accountant reveal, but neither write nor open bank documents (R62)', () => {
    expect(
      composeEmployeeCaller({
        ...base,
        roles: [ECompanyRole.ChiefAccountant],
        held: ['FIN-01-HR.view'],
      }),
    ).toMatchObject({ canWrite: false, canReveal: true, canOpenDocuments: false });
  });

  it('gives an administrator anywhere no write and no "Hiện", whatever else they hold (R01, R28)', () => {
    expect(composeEmployeeCaller({ ...base, isAdministrator: true })).toMatchObject({
      canCreate: false,
      canWrite: false,
      canDelete: false,
      canReveal: false,
    });
  });

  it('writes nothing at an inactive company (QT-16.2)', () => {
    expect(composeEmployeeCaller({ ...base, isCompanyActive: false })).toMatchObject({
      canCreate: false,
      canWrite: false,
      canDelete: false,
      canReveal: true,
    });
  });
});

describe('isLifecycleActionAllowed (R29 to R32)', () => {
  const working = {
    status: EEmployeeStatus.Active,
    resignationDate: null,
    rehireDate: null,
  };
  const leaving = { ...working, resignationDate: '2027-01-20' };
  const resigned = { ...leaving, status: EEmployeeStatus.Resigned };
  const returning = { ...resigned, rehireDate: '2027-03-01' };
  const all: TLifecycleAction[] = [
    'recordResignation',
    'changeResignation',
    'rehire',
    'changeRehire',
  ];
  const allowed = (state: IEmployeeState) =>
    all.filter((action) => isLifecycleActionAllowed(action, state));

  it('allows on each state only what its buttons offer', () => {
    expect(allowed(working)).toEqual(['recordResignation']);
    expect(allowed(leaving)).toEqual(['changeResignation']);
    expect(allowed(resigned)).toEqual(['rehire']);
    expect(allowed(returning)).toEqual(['changeRehire']);
  });
});
