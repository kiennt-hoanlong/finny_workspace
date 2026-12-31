import {
  AUDIT_SHARED_COMPANY,
  AUDIT_SYSTEM_ACTOR,
  EApiErrorCode,
  EAuditAction,
  EAuditLogSort,
  EAuditLogSortDirection,
  EAuditModule,
  IAuditLogQuery,
} from '@finny/shared';
import { AppException } from '../../common/exceptions/app.exception';
import {
  assertAuditLogQuery,
  composeAuditLogConditions,
  composeAuditLogOrder,
  sortCodesByName,
} from './audit-log-query.rules';

const HL = 'company-hl';
const MD = 'company-md';
const WEEK: IAuditLogQuery = { from: '2027-01-06', to: '2027-01-12' };

const textOf = (query: IAuditLogQuery, viewed: string[] = [HL]): string =>
  composeAuditLogConditions(query, viewed).sql.replace(/\s+/g, ' ');
const valuesOf = (query: IAuditLogQuery, viewed: string[] = [HL]): unknown[] =>
  composeAuditLogConditions(query, viewed).values;

describe('composeAuditLogConditions (FIN-21 UC-02)', () => {
  it('keeps to the companies the viewer may see and to the shared lines (A1)', () => {
    expect(textOf(WEEK)).toContain('(a."companyId" IS NULL OR a."companyId" = ANY(');
    expect(valuesOf(WEEK)).toContainEqual([HL]);
  });

  it('counts the days of the range in Vietnam time, both included (filter 1)', () => {
    expect(valuesOf(WEEK)).toContainEqual(new Date('2027-01-05T17:00:00.000Z'));
    expect(valuesOf(WEEK)).toContainEqual(new Date('2027-01-12T17:00:00.000Z'));
    expect(textOf(WEEK)).toContain('a."occurredAt" >=');
    expect(textOf(WEEK)).toContain('a."occurredAt" <');
  });

  it('finds the lines of a company and those about an account that held a role there (filter 2)', () => {
    const text = textOf({ ...WEEK, companyId: HL });

    expect(text).toContain('(a."companyId" =');
    expect(text).toContain('OR a."relatedCompanyIds" @> ARRAY[');
  });

  it('finds nothing for a company the viewer may not see (filter 2, A1)', () => {
    expect(textOf({ ...WEEK, companyId: MD })).toContain('FALSE');
    expect(valuesOf({ ...WEEK, companyId: MD })).not.toContain(MD);
  });

  it('finds the shared lines alone for "Dùng chung" (filter 2)', () => {
    expect(textOf({ ...WEEK, companyId: AUDIT_SHARED_COMPANY })).toContain(
      'AND a."companyId" IS NULL',
    );
  });

  it('finds the lines of nobody for "Hệ thống", of one person otherwise (filter 3)', () => {
    expect(textOf({ ...WEEK, actorId: AUDIT_SYSTEM_ACTOR })).toContain('a."actorId" IS NULL');
    expect(valuesOf({ ...WEEK, actorId: 'user-1' })).toContain('user-1');
  });

  it('filters by module, action, kind of record, source and the whole trace id (filters 4 to 7, 10)', () => {
    const query: IAuditLogQuery = {
      ...WEEK,
      module: EAuditModule.Fin13,
      action: EAuditAction.Post,
      objectType: 'JOURNAL_ENTRY',
      source: 'SETUP',
      traceId: '7f3a9c21',
    };
    const text = textOf(query);

    expect(text).toContain('a."module" =');
    expect(text).toContain('a."action" =');
    expect(text).toContain('a."objectType" =');
    expect(text).toContain('a."source" =');
    expect(text).toContain('a."traceId" =');
    expect(valuesOf(query)).toEqual(
      expect.arrayContaining(['FIN-13', 'POST', 'JOURNAL_ENTRY', 'SETUP', '7f3a9c21']),
    );
  });

  it('looks for part of the label, whatever its case and marks, wildcards taken as they are (filter 8)', () => {
    expect(textOf({ ...WEEK, subject: '2027-00012' })).toContain(
      'fold_search_text(a."objectLabel") LIKE fold_search_text(',
    );
    expect(valuesOf({ ...WEEK, subject: '2027-00012' })).toContain('%2027-00012%');
    expect(valuesOf({ ...WEEK, subject: '50%_' })).toContain('%50\\%\\_%');
  });

  it('leaves every other filter aside when a line number is given (filter 9)', () => {
    const query: IAuditLogQuery = { seq: '00012', module: EAuditModule.Fin13, from: '2027-01-06' };

    expect(textOf(query)).toContain('a."seq" =');
    expect(textOf(query)).not.toContain('a."module"');
    expect(textOf(query)).not.toContain('a."occurredAt"');
    expect(valuesOf(query)).toContain(12);
    expect(textOf(query)).toContain('a."companyId" IS NULL OR');
  });

  it('finds nothing for a number no line can have', () => {
    expect(textOf({ seq: '999999999999999999' })).toContain('FALSE');
  });
});

describe('assertAuditLogQuery', () => {
  const codeOf = (query: IAuditLogQuery): string | null => {
    try {
      assertAuditLogQuery(query);
      return null;
    } catch (error) {
      return error instanceof AppException ? error.code : 'OTHER';
    }
  };

  it('lets a whole range through, and a line number without any day', () => {
    expect(codeOf(WEEK)).toBeNull();
    expect(codeOf({ from: '2027-01-06', to: '2027-01-06' })).toBeNull();
    expect(codeOf({ seq: '10245' })).toBeNull();
  });

  it('refuses a range that runs backwards (E2)', () => {
    expect(codeOf({ from: '2027-01-13', to: '2027-01-12' })).toBe(
      EApiErrorCode.AuditLogRangeInvalid,
    );
  });

  it('refuses a missing day when no line number is given (E3)', () => {
    expect(codeOf({ to: '2027-01-12' })).toBe(EApiErrorCode.AuditLogRangeInvalid);
    expect(codeOf({ from: '2027-01-06' })).toBe(EApiErrorCode.AuditLogRangeInvalid);
  });

  it('refuses a trace id over 64 characters and a search over 100, each by its name (MSG-CHUNG-21)', () => {
    expect(codeOf({ ...WEEK, traceId: 'a'.repeat(64) })).toBeNull();
    expect(codeOf({ ...WEEK, subject: 'a'.repeat(100) })).toBeNull();
    expect(codeOf({ ...WEEK, traceId: 'a'.repeat(65) })).toBe(EApiErrorCode.AuditLogFilterTooLong);
    expect(codeOf({ ...WEEK, subject: 'a'.repeat(101) })).toBe(EApiErrorCode.AuditLogFilterTooLong);
  });
});

describe('sortCodesByName', () => {
  it('orders the codes by their Vietnamese name', () => {
    const codes = sortCodesByName({ UPDATE: 'Sửa', DELETE: 'Xóa', POST: 'Ghi sổ', CREATE: 'Thêm' });

    expect(codes).toEqual(['POST', 'UPDATE', 'CREATE', 'DELETE']);
  });

  it('puts Đ after D', () => {
    expect(sortCodesByName({ A: 'Đảo bút toán', B: 'Duyệt' })).toEqual(['B', 'A']);
  });
});

describe('composeAuditLogOrder', () => {
  const orderOf = (sort?: EAuditLogSort, direction?: EAuditLogSortDirection): string =>
    composeAuditLogOrder(sort, direction).sql.replace(/\s+/g, ' ');

  it('shows the newest line first when nothing is asked (step 1)', () => {
    expect(orderOf()).toBe('a."occurredAt" DESC, a."seq" DESC');
  });

  it('sorts by time both ways', () => {
    expect(orderOf(EAuditLogSort.OccurredAt, EAuditLogSortDirection.Asc)).toBe(
      'a."occurredAt" ASC, a."seq" ASC',
    );
  });

  it('sorts the other columns by what they show, the newest line first among equals', () => {
    expect(orderOf(EAuditLogSort.Action, EAuditLogSortDirection.Asc)).toMatch(
      /^array_position\(.*a\."action"\) ASC, a\."seq" DESC$/,
    );
    expect(orderOf(EAuditLogSort.Subject, EAuditLogSortDirection.Desc)).toBe(
      'fold_search_text(a."objectLabel") DESC, a."seq" DESC',
    );
    expect(orderOf(EAuditLogSort.Company, EAuditLogSortDirection.Asc)).toContain('Dùng chung');
    expect(orderOf(EAuditLogSort.Actor, EAuditLogSortDirection.Asc)).toContain('Hệ thống');
  });
});
