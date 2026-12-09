import { EAuditAction, EAuditObjectType, EAuditSource } from '@finny/shared';
import { Prisma } from '@prisma/client';
import {
  computeAuditHash,
  findBrokenAuditLine,
  IAuditLine,
  IAuditLineContent,
  prepareAuditValues,
  shapeAuditValues,
} from './audit-log.rules';

const encrypt = (value: string): string => `enc(${value})`;
const before = { name: 'Old' };
const after = { name: 'New' };

const content = (overrides: Partial<IAuditLineContent> = {}): IAuditLineContent => ({
  seq: 1,
  occurredAt: new Date('2027-01-06T01:05:12.000Z'),
  companyId: 'company-1',
  relatedCompanyIds: [],
  actorId: 'user-1',
  runBy: null,
  action: EAuditAction.Update,
  module: 'FIN-01',
  objectType: EAuditObjectType.User,
  objectId: 'user-2',
  before,
  after,
  ip: '113.190.25.14',
  userAgent: 'Chrome',
  traceId: 'trace-1',
  source: EAuditSource.User,
  ...overrides,
});

/** A chain of lines the way the service writes them, starting after `previousHash`. */
const chain = (length: number, previousHash = ''): IAuditLine[] => {
  const lines: IAuditLine[] = [];
  let last = previousHash;
  for (let seq = 1; seq <= length; seq += 1) {
    const line = content({ seq, objectId: `user-${seq}` });
    last = computeAuditHash(line, last);
    lines.push({ ...line, hash: last });
  }
  return lines;
};

describe('shapeAuditValues: which of before and after a line keeps (FIN-21 QT-05)', () => {
  it.each([
    [EAuditAction.Create, null, after],
    [EAuditAction.Delete, before, null],
    [EAuditAction.Update, before, after],
    [EAuditAction.EmergencyLock, before, after],
    [EAuditAction.Login, null, null],
    [EAuditAction.Rejected, null, after],
    [EAuditAction.Reveal, null, after],
    [EAuditAction.Export, null, after],
    [EAuditAction.TempLock, null, after],
  ])('%s', (action, expectedBefore, expectedAfter) => {
    expect(shapeAuditValues(action, before, after)).toEqual({
      before: expectedBefore,
      after: expectedAfter,
    });
  });

  it('treats a value that was not given as empty', () => {
    expect(shapeAuditValues(EAuditAction.Update, undefined, after)).toEqual({
      before: null,
      after,
    });
  });
});

describe('prepareAuditValues', () => {
  it('drops passwords, tokens and other credentials at any depth (FIN-21 QT-34)', () => {
    const prepared = prepareAuditValues(
      {
        email: 'ada@example.com',
        password: 'plain',
        passwordHash: 'argon',
        refreshTokenHash: 'sha',
        accessToken: 'jwt',
        session: { id: 's1', refreshToken: 'r', apiSecret: 'x' },
        connections: [{ name: 'lark', credential: 'c', otp: '123456' }],
      },
      encrypt,
    );

    expect(prepared).toEqual({
      email: 'ada@example.com',
      session: { id: 's1' },
      connections: [{ name: 'lark' }],
    });
  });

  it('drops the credentials of a connection and of a request', () => {
    expect(
      prepareAuditValues(
        { name: 'lark', apiKey: 'k', privateKey: 'p', authorization: 'Bearer x', cookie: 'c' },
        encrypt,
      ),
    ).toEqual({ name: 'lark' });
  });

  it.each([
    'oldPassword',
    'confirmPassword',
    'passwordConfirmation',
    'temporaryPassword',
    'resetToken',
    'sessionToken',
    'idToken',
    'secretKey',
    'accessKey',
    'registrationOtp',
    'PASSWORD',
  ])('drops %s', (field) => {
    expect(prepareAuditValues({ name: 'Ada', [field]: 'x' }, encrypt)).toEqual({ name: 'Ada' });
  });

  it('encrypts a personal data field whatever case its name is written in', () => {
    expect(prepareAuditValues({ CitizenId: '001099012345' }, encrypt)).toEqual({
      CitizenId: 'enc(001099012345)',
    });
  });

  it('keeps a field named __proto__ as a field', () => {
    const parsed = JSON.parse('{"__proto__":{"a":1},"name":"x"}') as Record<string, unknown>;

    expect(JSON.stringify(prepareAuditValues(parsed, encrypt))).toBe(
      '{"__proto__":{"a":1},"name":"x"}',
    );
  });

  it('stores nothing for a value that serialises to nothing', () => {
    class Opaque {
      toJSON(): undefined {
        return undefined;
      }
    }

    expect(prepareAuditValues({ handle: new Opaque() }, encrypt)).toEqual({ handle: null });
  });

  it('keeps fields that are only about a password or a token, not one themselves', () => {
    const tempPasswordUntil = new Date('2027-01-06T02:15:00.000Z');

    expect(
      prepareAuditValues(
        {
          name: 'Ada',
          mustChangePassword: true,
          tempPasswordUntil,
          passwordChangedAt: tempPasswordUntil,
          secretaryId: 'user-9',
          tokenCount: 2,
        },
        encrypt,
      ),
    ).toEqual({
      name: 'Ada',
      mustChangePassword: true,
      tempPasswordUntil: '2027-01-06T02:15:00.000Z',
      passwordChangedAt: '2027-01-06T02:15:00.000Z',
      secretaryId: 'user-9',
      tokenCount: 2,
    });
  });

  it('encrypts a personal data field whatever shape its value has', () => {
    expect(
      prepareAuditValues(
        { citizenId: ['001099012345'], bankAccountNo: { value: '1903456789' } },
        encrypt,
      ),
    ).toEqual({
      citizenId: 'enc(["001099012345"])',
      bankAccountNo: 'enc({"value":"1903456789"})',
    });
  });

  it('encrypts personal data fields at any depth and leaves the rest readable (FIN-01 QT-21a)', () => {
    const prepared = prepareAuditValues(
      {
        fullName: 'Ada',
        citizenId: '001099012345',
        personalTaxCode: '8012345678',
        socialInsuranceNo: '0123456789',
        bankAccountNo: 1903456789,
        request: { oldAccountNo: '111122223333', newAccountNo: '444455556666', reason: 'New bank' },
      },
      encrypt,
    );

    expect(prepared).toEqual({
      fullName: 'Ada',
      citizenId: 'enc(001099012345)',
      personalTaxCode: 'enc(8012345678)',
      socialInsuranceNo: 'enc(0123456789)',
      bankAccountNo: 'enc(1903456789)',
      request: {
        oldAccountNo: 'enc(111122223333)',
        newAccountNo: 'enc(444455556666)',
        reason: 'New bank',
      },
    });
  });

  it('keeps an empty personal data field empty', () => {
    expect(prepareAuditValues({ citizenId: null }, encrypt)).toEqual({ citizenId: null });
  });

  it('stores dates as ISO text and leaves out what has no value', () => {
    expect(
      prepareAuditValues(
        { hireDate: new Date('2027-01-06T00:00:00.000Z'), jobTitle: undefined, sortOrder: 3 },
        encrypt,
      ),
    ).toEqual({ hireDate: '2027-01-06T00:00:00.000Z', sortOrder: 3 });
  });

  it('writes exact numbers as text: a Decimal the way it serialises, a bigint in full', () => {
    expect(
      prepareAuditValues(
        { price: new Prisma.Decimal('1234567.89'), total: 9007199254740993n },
        encrypt,
      ),
    ).toEqual({ price: '1234567.89', total: '9007199254740993' });
  });

  it('gives back nothing for nothing', () => {
    expect(prepareAuditValues(null, encrypt)).toBeNull();
  });
});

describe('computeAuditHash (FIN-21 QT-33)', () => {
  it('is 64 hexadecimal characters', () => {
    expect(computeAuditHash(content(), '')).toMatch(/^[0-9a-f]{64}$/);
  });

  it('is the same for the same line, whatever order its values were given in', () => {
    const reordered = content({ after: { role: 'HR', name: 'New' } });
    const original = content({ after: { name: 'New', role: 'HR' } });

    expect(computeAuditHash(reordered, 'previous')).toBe(computeAuditHash(original, 'previous'));
  });

  it.each([
    ['seq', { seq: 2 }],
    ['occurredAt', { occurredAt: new Date('2027-01-06T01:05:13.000Z') }],
    ['companyId', { companyId: null }],
    ['relatedCompanyIds', { relatedCompanyIds: ['company-2'] }],
    ['actorId', { actorId: 'user-9' }],
    ['runBy', { runBy: 'Lead developer, document 05/2027' }],
    ['action', { action: EAuditAction.Delete }],
    ['module', { module: 'FIN-01-HR' }],
    ['objectType', { objectType: EAuditObjectType.Employee }],
    ['objectId', { objectId: 'user-3' }],
    ['before', { before: { name: 'Older' } }],
    ['after', { after: { name: 'Newer' } }],
    ['ip', { ip: '113.190.25.15' }],
    ['userAgent', { userAgent: 'Safari' }],
    ['traceId', { traceId: 'trace-2' }],
    ['source', { source: EAuditSource.Schedule }],
  ] satisfies [string, Partial<IAuditLineContent>][])(
    'changes when %s changes',
    (_name, change) => {
      expect(computeAuditHash(content(change), '')).not.toBe(computeAuditHash(content(), ''));
    },
  );

  it('changes when the hash of the line before changes', () => {
    expect(computeAuditHash(content(), 'a')).not.toBe(computeAuditHash(content(), 'b'));
  });
});

describe('findBrokenAuditLine', () => {
  it('finds nothing wrong in a chain that was not touched', () => {
    expect(findBrokenAuditLine(chain(5), '')).toBeNull();
  });

  it('checks a chain that starts after lines removed by retention', () => {
    const [first, ...rest] = chain(5);

    expect(findBrokenAuditLine(rest, first?.hash ?? '')).toBeNull();
  });

  it('names the first line whose content was changed', () => {
    const lines = chain(5).map((line) =>
      line.seq === 3 ? { ...line, after: { name: 'Forged' } } : line,
    );

    expect(findBrokenAuditLine(lines, '')).toBe(3);
  });

  it('names the line after a removed one', () => {
    const lines = chain(5).filter((line) => line.seq !== 3);

    expect(findBrokenAuditLine(lines, '')).toBe(4);
  });

  it('names a line whose stored hash was replaced', () => {
    const lines = chain(5).map((line) =>
      line.seq === 5 ? { ...line, hash: 'f'.repeat(64) } : line,
    );

    expect(findBrokenAuditLine(lines, '')).toBe(5);
  });
});
