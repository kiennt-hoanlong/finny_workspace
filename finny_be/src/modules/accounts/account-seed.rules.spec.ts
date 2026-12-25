import { readFileSync } from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { EAccountType, EBalanceNature, EManualControlLevel } from '@finny/shared';
import { DEFAULT_ATTRIBUTES, SEEDED_ATTRIBUTES } from '../../testing/report-attributes.fixtures';
import { composeSeedSql, parseCsv, toSeedAccounts } from './account-seed.rules';

const HEADER =
  'Số hiệu tài khoản,Tên tài khoản,Tên tiếng Anh,Tài khoản cấp trên,Loại tài khoản,Tính chất số dư,' +
  'Theo dõi đối tượng công nợ,Theo dõi nguyên tệ,Bắt buộc nhân viên,Bắt buộc phòng ban,Bắt buộc dự án,' +
  'Bắt buộc hạng mục chi phí,Bắt buộc nguồn tiền,Khoản mục tiền tệ có gốc ngoại tệ,Khóa ghi sổ,' +
  'Mức kiểm soát lập tay,Tài khoản MISA cũ (Thông tư 133)';
const PRISMA_DIR = path.join(__dirname, '../../../prisma');
const NO = 'Không';
const row = (fields: string[]): string => fields.join(',');
/** The seven tracking columns: "Có" where given, "Không" elsewhere. */
const flags = (tracking: string[]): string[] =>
  Array.from({ length: 7 }, (_, index) => tracking[index] || NO);

const CSV = [
  `\uFEFF${HEADER}`,
  row([
    '111',
    'Tiền mặt',
    'Cash',
    '',
    'Tài sản',
    'Dư Nợ',
    ...flags(['', 'Có', '', '', '', '', 'Có']),
    'Có',
    NO,
    'Nhạy cảm',
    '1111',
  ]),
  row([
    '1111',
    'Tiền Việt Nam',
    'Vietnamese dong',
    '111',
    'Tài sản',
    'Dư Nợ',
    ...flags(['', '', '', '', '', '', 'Có']),
    NO,
    NO,
    'Nhạy cảm',
    '',
  ]),
  row([
    '136',
    'Phải thu nội bộ',
    'Internal receivables',
    '',
    'Tài sản',
    'Dư Nợ',
    ...flags([]),
    NO,
    'Có',
    'Tự do',
    '',
  ]),
  row([
    '153',
    '"Công cụ, dụng cụ"',
    'Tools and supplies',
    '',
    'Tài sản',
    'Dư Nợ',
    ...flags([]),
    NO,
    NO,
    'Tự do',
    '',
  ]),
].join('\r\n');

describe('account seed (FIN-02 system-jobs Dữ liệu nạp sẵn)', () => {
  it('reads a CSV with a BOM, quoted commas and CRLF line ends', () => {
    const rows = parseCsv(CSV);

    expect(rows).toHaveLength(5);
    expect(rows[0]?.[0]).toBe('Số hiệu tài khoản');
    expect(rows[4]?.[1]).toBe('Công cụ, dụng cụ');
  });

  it('turns the words of the file into the values of the chart, with the level from the parent', () => {
    const { accounts } = toSeedAccounts(parseCsv(CSV));
    const cash = accounts.find(({ code }) => code === '111');
    const vnd = accounts.find(({ code }) => code === '1111');

    expect(cash).toMatchObject({
      name: 'Tiền mặt',
      nameEn: 'Cash',
      parentCode: null,
      level: 1,
      type: EAccountType.Asset,
      balanceNature: EBalanceNature.Debit,
      tracksForeignCurrency: true,
      requiresCashSource: true,
      isForeignMonetaryItem: true,
      postingLocked: false,
      manualControlLevel: EManualControlLevel.Sensitive,
    });
    expect(vnd).toMatchObject({ parentCode: '111', level: 2 });
    expect(accounts.find(({ code }) => code === '136')?.postingLocked).toBe(true);
  });

  it('QT-08 switches on in a child every dimension its parent tracks, and says which', () => {
    const { accounts, inherited } = toSeedAccounts(parseCsv(CSV));

    expect(accounts.find(({ code }) => code === '1111')?.tracksForeignCurrency).toBe(true);
    expect(inherited).toEqual([{ code: '1111', fields: ['tracksForeignCurrency'] }]);
  });

  it('refuses a word it does not know, naming the row', () => {
    const wrong = CSV.replace(
      'Phải thu nội bộ,Internal receivables,,Tài sản',
      'Phải thu nội bộ,Internal receivables,,Tài sản ngắn hạn',
    );

    expect(() => toSeedAccounts(parseCsv(wrong))).toThrow('136');
  });

  it('refuses a parent that is not in the file', () => {
    const orphan = `${CSV}\r\n${row(['3341', 'Phải trả công nhân viên', 'Payables to staff', '334', 'Nợ phải trả', 'Lưỡng tính', ...flags([]), NO, NO, 'Tự do', ''])}`;

    expect(() => toSeedAccounts(parseCsv(orphan))).toThrow('3341');
  });

  it('QT-81 refuses a child looser than its parent', () => {
    const looser = CSV.replace(`${NO},${NO},Nhạy cảm,\r\n136`, `${NO},${NO},Tự do,\r\n136`);

    expect(() => toSeedAccounts(parseCsv(looser))).toThrow('1111');
  });

  it('QT-05 d refuses a child code that does not start with its parent code', () => {
    const wrongPrefix = CSV.replace('1111,Tiền Việt Nam', '1211,Tiền Việt Nam');

    expect(() => toSeedAccounts(parseCsv(wrongPrefix))).toThrow('1211');
  });

  it('refuses a code written twice', () => {
    const twice = `${CSV}\r\n${CSV.split('\r\n')[3]}`;

    expect(() => toSeedAccounts(parseCsv(twice))).toThrow('136');
  });

  it('refuses a parent cycle, naming an account in it', () => {
    const cycle = CSV.replace(',Cash,,', ',Cash,1111,');

    expect(() => toSeedAccounts(parseCsv(cycle))).toThrow(/cycle/);
  });

  it('refuses a quote that is never closed', () => {
    expect(() => parseCsv(`${HEADER}\r\n"Công cụ, dụng cụ,153`)).toThrow(/quote/);
  });

  it('writes standard shared accounts, parents first, skipping a code already there', () => {
    const sql = composeSeedSql(toSeedAccounts(parseCsv(CSV)).accounts);

    expect(sql.indexOf("'111'")).toBeLessThan(sql.indexOf("'1111'"));
    expect(sql).toContain('ON CONFLICT ("code") WHERE "companyId" IS NULL DO NOTHING');
    expect(sql).toContain("'Công cụ, dụng cụ'");
    expect(sql).toContain('"isStandard"');
    expect(sql).not.toContain('MISA');
  });

  it('doubles a quote inside a name so the SQL stays one string', () => {
    const quoted = CSV.replace('Phải thu nội bộ', "Phải thu nội bộ 'HL'");

    expect(composeSeedSql(toSeedAccounts(parseCsv(quoted)).accounts)).toContain(
      "'Phải thu nội bộ ''HL'''",
    );
  });

  describe('US-13: the three columns the reports read', () => {
    const read = (file: string): string =>
      readFileSync(path.join(PRISMA_DIR, 'seed-data', file), 'utf8');
    const NEW_FILE = '2026-12-23/nap-san-tai-khoan-tt99.csv';
    const attributesOf = (csv: string) =>
      toSeedAccounts(parseCsv(csv)).accounts.map(
        ({ code, termSplit, balanceBySubAccount, dueDateSource }) =>
          [code, { termSplit, balanceBySubAccount, dueDateSource }] as const,
      );

    it('H02 reads the 33 accounts that differ from the default', () => {
      const changed = attributesOf(read(NEW_FILE)).filter(
        ([, attributes]) => !isDeepStrictEqual(attributes, DEFAULT_ATTRIBUTES),
      );

      expect(Object.fromEntries(changed)).toEqual(SEEDED_ATTRIBUTES);
      expect(changed).toHaveLength(33);
    });

    it('a file without them has the values of the columns', () => {
      const old = attributesOf(read('nap-san-tai-khoan-tt99.csv'));

      expect(old).toHaveLength(195);
      old.forEach(([, attributes]) => expect(attributes).toEqual(DEFAULT_ATTRIBUTES));
    });

    it('R15 refuses a word it does not know, naming the account', () => {
      const wrong = read(NEW_FILE).replace(',Tách,', ',Tách đôi,');

      expect(() => toSeedAccounts(parseCsv(wrong))).toThrow(
        /^Account \d+: "Tách đôi" is not a value of Kỳ hạn$/,
      );
    });
  });

  it('US-11 H15 the 17-column file still gives the merged migration, word for word', () => {
    const rows = parseCsv(
      readFileSync(path.join(PRISMA_DIR, 'seed-data/nap-san-tai-khoan-tt99.csv'), 'utf8'),
    );
    const migration = readFileSync(
      path.join(PRISMA_DIR, 'migrations/20261217090000_fin02_seed_accounts/migration.sql'),
      'utf8',
    );

    expect(rows[0]).toHaveLength(17);
    expect(rows[0]?.[16]).toBe('Tài khoản MISA cũ (Thông tư 133)');
    expect(migration.endsWith(`\n${composeSeedSql(toSeedAccounts(rows).accounts)}\n`)).toBe(true);
  });
});
