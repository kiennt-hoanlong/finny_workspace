import { EAuditAction, EAuditModule, EAuditObjectType, EAuditScreen } from '@finny/shared';
import { composeScreenEntry } from './screen-entry';

describe('composeScreenEntry: an export or a print line (FIN-21, table 4.1 row 6)', () => {
  it('is about the screen, named in the after value next to the filter and the count', () => {
    expect(
      composeScreenEntry(EAuditAction.Export, EAuditScreen.Accounts, {
        module: EAuditModule.Fin02,
        companyId: 'company-1',
        after: { filter: { type: 'EXPENSE' }, count: 3 },
      }),
    ).toEqual({
      action: EAuditAction.Export,
      objectType: EAuditObjectType.Screen,
      objectId: null,
      module: EAuditModule.Fin02,
      companyId: 'company-1',
      after: { screen: EAuditScreen.Accounts, filter: { type: 'EXPENSE' }, count: 3 },
    });
  });

  it('keeps a print apart from an export, and shared data without a company', () => {
    expect(
      composeScreenEntry(EAuditAction.Print, EAuditScreen.AccessReview, {
        module: EAuditModule.Fin01,
        companyId: null,
        after: { q: null },
      }),
    ).toMatchObject({
      action: EAuditAction.Print,
      objectType: EAuditObjectType.Screen,
      companyId: null,
      after: { screen: EAuditScreen.AccessReview, q: null },
    });
  });

  it('does not let the values of the caller replace the name of the screen', () => {
    const entry = composeScreenEntry(EAuditAction.Export, EAuditScreen.Partners, {
      module: EAuditModule.Fin03,
      companyId: null,
      after: { screen: 'SOMETHING_ELSE', rowCount: 1 },
    });

    expect(entry.after).toEqual({ screen: EAuditScreen.Partners, rowCount: 1 });
  });
});
