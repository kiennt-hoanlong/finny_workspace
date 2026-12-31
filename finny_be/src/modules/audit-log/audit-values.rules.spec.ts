import { composeAuditValueRows, showAuditValue } from './audit-values.rules';

/** As `PiiCipherService.decrypt`: a value that is not encrypted is refused. */
const decrypt = (stored: string): string => {
  if (!stored.startsWith('enc:')) {
    throw new Error('This is not an encrypted value');
  }
  return stored.slice('enc:'.length);
};

describe('showAuditValue (FIN-21 QT-11 c)', () => {
  it('shows the last four characters of a personal number stored encrypted', () => {
    expect(showAuditValue('citizenId', 'enc:001099012345', decrypt)).toBe('********2345');
    expect(showAuditValue('bankAccountNo', 'enc:0011009876543', decrypt)).toBe('*********6543');
  });

  it('shows a number stored masked as it is, and masks one stored in clear', () => {
    expect(showAuditValue('accountNumber', '*********6543', decrypt)).toBe('*********6543');
    expect(showAuditValue('accountNumber', '0011001234567', decrypt)).toBe('*********4567');
    expect(showAuditValue('personalTaxCode', '8012345678', decrypt)).toBe('******5678');
  });

  it('leaves nothing of a number of four characters or fewer, and nothing for no number', () => {
    expect(showAuditValue('identityNo', 'enc:123', decrypt)).toBe('***');
    expect(showAuditValue('identityNo', null, decrypt)).toBeNull();
  });

  it('masks each number of a list, stored as the writer does: one encrypted text of the list', () => {
    expect(showAuditValue('otherIdentityNos', 'enc:["B1234567","C7654321"]', decrypt)).toBe(
      '****4567, ****4321',
    );
    expect(showAuditValue('otherIdentityNos', ['enc:B1234567', 'C7654321'], decrypt)).toBe(
      '****4567, ****4321',
    );
  });

  it('masks a number kept as a number', () => {
    expect(showAuditValue('accountNumber', 1234567890, decrypt)).toBe('******7890');
  });

  it('masks a number named inside a nested value (QT-11 d)', () => {
    expect(
      showAuditValue(
        'changes',
        [
          { field: 'accountNumber', before: null, after: '0011001234567' },
          { field: 'name', before: 'Quỹ A', after: 'Quỹ B' },
        ],
        decrypt,
      ),
    ).toBe(
      '[{"field":"accountNumber","before":null,"after":"*********4567"},{"field":"name","before":"Quỹ A","after":"Quỹ B"}]',
    );
    expect(showAuditValue('holder', { name: 'An', citizenId: 'enc:001099012345' }, decrypt)).toBe(
      '{"name":"An","citizenId":"********2345"}',
    );
  });

  it('shows any other value as it is stored', () => {
    expect(showAuditValue('name', 'Công ty Minh An', decrypt)).toBe('Công ty Minh An');
    expect(showAuditValue('paymentTermDays', 45, decrypt)).toBe(45);
    expect(showAuditValue('isActive', false, decrypt)).toBe(false);
    expect(showAuditValue('note', undefined, decrypt)).toBeNull();
  });

  it('shows a nested value as text', () => {
    expect(showAuditValue('groups', ['A', 'B'], decrypt)).toBe('A, B');
    expect(showAuditValue('filter', { module: 'FIN-13' }, decrypt)).toBe('{"module":"FIN-13"}');
  });
});

describe('composeAuditValueRows (UC-02 step 5, A2)', () => {
  it('gives one row a field and marks the fields that changed', () => {
    const rows = composeAuditValueRows(
      { code: 'DT00125', paymentTermDays: 30 },
      { code: 'DT00125', paymentTermDays: 45 },
      decrypt,
    );

    expect(rows).toEqual([
      { key: 'code', before: 'DT00125', after: 'DT00125', isChanged: false },
      { key: 'paymentTermDays', before: 30, after: 45, isChanged: true },
    ]);
  });

  it('leaves the before column empty for a line "Thêm"', () => {
    expect(composeAuditValueRows(null, { code: 'DT00126' }, decrypt)).toEqual([
      { key: 'code', before: null, after: 'DT00126', isChanged: true },
    ]);
  });

  it('leaves the after column empty for a line "Xóa", and keeps every value it had', () => {
    expect(composeAuditValueRows({ code: 'DT00125', name: 'Minh An' }, null, decrypt)).toEqual([
      { key: 'code', before: 'DT00125', after: null, isChanged: true },
      { key: 'name', before: 'Minh An', after: null, isChanged: true },
    ]);
  });

  it('has no table for a line without either value (a login)', () => {
    expect(composeAuditValueRows(null, null, decrypt)).toBeNull();
  });

  it('compares the numbers of a person as they are shown', () => {
    const rows = composeAuditValueRows(
      { citizenId: 'enc:001099012345' },
      { citizenId: 'enc:001099019999' },
      decrypt,
    );

    expect(rows).toEqual([
      { key: 'citizenId', before: '********2345', after: '********9999', isChanged: true },
    ]);
  });
});
