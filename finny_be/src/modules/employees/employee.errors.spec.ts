import { Prisma } from '@prisma/client';
import { isRequestAlreadyPending, takenEmployeeField } from './employee.errors';

const uniqueViolation = (target: unknown): Prisma.PrismaClientKnownRequestError =>
  new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
    meta: { target },
  });

describe('employee write errors', () => {
  it.each([
    [['companyId', 'code'], 'code'],
    [['companyId', 'userId'], 'userId'],
    [['companyId', 'citizenIdHash'], 'citizenId'],
    [['companyId', 'personalTaxCodeHash'], 'personalTaxCode'],
    [['companyId', 'socialInsuranceNoHash'], 'socialInsuranceNo'],
    ['employees_companyId_citizenIdHash_key', 'citizenId'],
    ['employees_companyId_code_ci_key', 'code'],
  ])('names the form field the unique index %j refused', (target, field) => {
    expect(takenEmployeeField(uniqueViolation(target))).toBe(field);
  });

  it('names nothing for another error', () => {
    expect(takenEmployeeField(new Error('boom'))).toBeNull();
    expect(takenEmployeeField(uniqueViolation(['partnerId']))).toBeNull();
  });

  it('tells the one-waiting-request index apart (Đ2e)', () => {
    expect(isRequestAlreadyPending(uniqueViolation(['employeeId']))).toBe(true);
    expect(
      isRequestAlreadyPending(uniqueViolation('payroll_account_requests_one_pending_key')),
    ).toBe(true);
    expect(isRequestAlreadyPending(uniqueViolation(['documentId']))).toBe(false);
  });
});
