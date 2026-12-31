import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { AuditLogQueryDto } from './audit-log-query.dto';

const failingFields = (query: Record<string, string>): string[] =>
  validateSync(plainToInstance(AuditLogQueryDto, query)).map(({ property }) => property);

describe('AuditLogQueryDto (FIN-21 UC-02, table "Điều kiện lọc nhật ký")', () => {
  it('takes a line number with leading zeros, up to 18 digits (filter 9)', () => {
    expect(failingFields({ seq: '10245' })).toEqual([]);
    expect(failingFields({ seq: '00012' })).toEqual([]);
    expect(failingFields({ seq: '9'.repeat(18) })).toEqual([]);
  });

  it.each(['0', '000', '12a45', '-1', '1.5', '9'.repeat(19), ''])(
    'refuses "%s" as a line number',
    (seq) => {
      expect(failingFields({ seq })).toEqual(['seq']);
    },
  );

  it('refuses a day that does not exist or is not written year first (E3)', () => {
    expect(failingFields({ from: '2027-02-31' })).toEqual(['from']);
    expect(failingFields({ to: '12/01/2027' })).toEqual(['to']);
    expect(failingFields({ from: '2027-01-06', to: '2027-01-12' })).toEqual([]);
  });

  it('refuses a value outside the lists and a column that does not sort', () => {
    expect(
      failingFields({
        module: 'FIN-99',
        action: 'HACK',
        objectType: 'NOPE',
        source: 'X',
        sort: 'hash',
        direction: 'up',
      }),
    ).toEqual(['module', 'action', 'objectType', 'source', 'sort', 'direction']);
  });

  it('shows 50 lines a page and no more', () => {
    expect(plainToInstance(AuditLogQueryDto, {}).limit).toBe(50);
    expect(failingFields({ limit: '51' })).toEqual(['limit']);
    expect(failingFields({ limit: '0' })).toEqual(['limit']);
  });

  it('cuts the spaces around the two typed filters (filter 8)', () => {
    const query = plainToInstance(AuditLogQueryDto, { subject: '  DT00125  ', traceId: ' 7f3a ' });

    expect(query.subject).toBe('DT00125');
    expect(query.traceId).toBe('7f3a');
  });
});
