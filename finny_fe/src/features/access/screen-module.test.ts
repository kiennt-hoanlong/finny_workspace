import { EAuditModule } from '@finny/shared';

import { findScreenModule } from './screen-module';

describe('findScreenModule', () => {
  it.each([
    ['/system/users', EAuditModule.Fin01],
    ['/system/users/', EAuditModule.Fin01],
    ['/system/users/u-1', EAuditModule.Fin01],
    // The router matches a path whatever its case.
    ['/System/Users', EAuditModule.Fin01],
    ['/CATALOGS/partners/pt-1', EAuditModule.Fin03],
    ['/system/employees/e-1', EAuditModule.Fin01Hr],
    ['/catalogs/partners/new', EAuditModule.Fin03],
    ['/catalogs/fiscal-years/fy-1', EAuditModule.Fin02],
    ['/ledger/journal/drafts', EAuditModule.Fin13],
    // An overview that several modules open: the first of them.
    ['/system', EAuditModule.Fin01],
    ['/catalogs', EAuditModule.Fin02],
  ])('takes %s to the module of its closest entry', (path, module) => {
    expect(findScreenModule(path)).toBe(module);
  });

  it.each([
    '/',
    '/profile',
    '/change-password',
    '/no-such-page',
    // Entries of the side menu that have no pages yet.
    '/cash',
    // Open to whoever a request waits for, without a cell.
    '/system/ceo-approvals',
    '/system/payroll-approvals',
    '/catalogs/partners/code-changes/pcc-1',
    '/catalogs/Partners/Code-Changes/pcc-1',
  ])('finds no module for %s', (path) => {
    expect(findScreenModule(path)).toBeNull();
  });

  it('does not take a longer name for a page under the entry', () => {
    expect(findScreenModule('/ledgers')).toBeNull();
  });
});
