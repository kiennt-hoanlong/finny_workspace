import { EAuditAction, EAuditObjectType } from '@finny/shared';
import {
  composeReportLines,
  findInactiveAccounts,
  IReportedLine,
  NOT_REPORTED_ACTIONS,
  reportedMonthOf,
} from './monthly-report.rules';

describe('monthly exception report (QT-46.2, QT-46.3, QT-46.6)', () => {
  it('reports the month before the run, read in Viet Nam', () => {
    // 00:30 on 01/02/2027 in Viet Nam is still 31/01 in UTC.
    expect(reportedMonthOf(new Date('2027-01-31T17:30:00Z'))).toEqual({
      month: '2027-01',
      from: new Date('2026-12-31T17:00:00.000Z'),
      to: new Date('2027-01-31T17:00:00.000Z'),
    });
  });

  it('leaves out logins and logouts (FIN-21, rows 12 and 24 of the logged actions)', () => {
    expect([...NOT_REPORTED_ACTIONS].sort()).toEqual([EAuditAction.Login, EAuditAction.Logout]);
  });

  const line = (overrides: Partial<IReportedLine>): IReportedLine => ({
    occurredAt: new Date('2027-01-11T02:00:00Z'),
    actorName: 'Vũ Thị Hạnh',
    action: EAuditAction.Update,
    objectType: EAuditObjectType.Employee,
    subject: null,
    before: null,
    after: null,
    ...overrides,
  });

  it('lists each change with when, who, what and on whom, oldest first, and never a number (H48)', () => {
    const lines = composeReportLines([
      line({
        action: EAuditAction.Create,
        objectType: EAuditObjectType.PayrollAccountRequest,
        subject: 'NV012 Đặng Thu Trang',
        after: { kind: 'CHANGE', acknowledged: [], newAccountNo: '1903456789012' },
      }),
      line({ occurredAt: new Date('2027-01-05T02:00:00Z'), actorName: null }),
    ]);

    expect(lines).toEqual([
      '09:00 05/01/2027 · Hệ thống · sửa hồ sơ nhân viên',
      '09:00 11/01/2027 · Vũ Thị Hạnh · gửi đề nghị đổi tài khoản nhận lương · NV012 Đặng Thu Trang',
    ]);
  });

  it('keeps a name as it was typed: the mail is plain text (E33)', () => {
    const [reported] = composeReportLines([line({ subject: 'NV099 <b>Thu</b>' })]);

    expect(reported).toContain('NV099 <b>Thu</b>');
  });

  it('counts the looks at full numbers and the refusals once per person, with how many (QT-21a f, QT-34)', () => {
    const lines = composeReportLines([
      line({ action: EAuditAction.Reveal }),
      line({ action: EAuditAction.Reveal, objectType: EAuditObjectType.PayrollAccountRequest }),
      line({ action: EAuditAction.Rejected, actorName: 'Quản trị viên' }),
    ]);

    expect(lines).toEqual(['Vũ Thị Hạnh · xem đủ số 2 lần', 'Quản trị viên · bị từ chối 1 lần']);
  });

  it('finds the open accounts not signed in for more than 90 days, counting from creation when never (H49)', () => {
    const at = new Date('2027-02-01T00:00:00Z');
    const accounts = findInactiveAccounts(
      [
        {
          name: 'A',
          lastLoginAt: new Date('2026-10-29T00:00:00Z'),
          createdAt: new Date('2026-01-01T00:00:00Z'),
        },
        { name: 'B', lastLoginAt: null, createdAt: new Date('2026-10-24T00:00:00Z') },
        {
          name: 'C',
          lastLoginAt: new Date('2026-11-10T00:00:00Z'),
          createdAt: new Date('2026-01-01T00:00:00Z'),
        },
      ],
      at,
    );

    expect(accounts).toEqual(['A · 95 ngày không đăng nhập', 'B · 100 ngày không đăng nhập']);
  });
});
