import { EAuditObjectType } from '@finny/shared';
import {
  composeSubjectLabel,
  OBJECT_LABEL_MAX_LENGTH,
  readSubjectLabel,
} from './audit-subject.rules';

describe('composeSubjectLabel (FIN-21 UC-01, Dữ liệu 7)', () => {
  it('shows the code, then the name', () => {
    expect(composeSubjectLabel('DT00125', 'Công ty TNHH Vật tư Minh An')).toBe(
      'DT00125 Công ty TNHH Vật tư Minh An',
    );
  });

  it('shows the one it has', () => {
    expect(composeSubjectLabel(null, 'Nguyễn Văn A')).toBe('Nguyễn Văn A');
    expect(composeSubjectLabel('BT-2027-00012', undefined)).toBe('BT-2027-00012');
    expect(composeSubjectLabel(2027, null)).toBe('2027');
  });

  it('has nothing to show for a record without a code or a name', () => {
    expect(composeSubjectLabel(null, null)).toBeNull();
    expect(composeSubjectLabel('  ', '')).toBeNull();
  });

  it('cuts a label longer than its column', () => {
    const label = composeSubjectLabel('DT1', 'a'.repeat(OBJECT_LABEL_MAX_LENGTH));

    expect(label).toHaveLength(OBJECT_LABEL_MAX_LENGTH);
  });
});

describe('readSubjectLabel', () => {
  it('reads a partner by its code and name', () => {
    const label = readSubjectLabel(EAuditObjectType.Partner, { code: 'DT00125', name: 'Minh An' });

    expect(label).toBe('DT00125 Minh An');
  });

  it('reads an employee by its code and full name', () => {
    const label = readSubjectLabel(EAuditObjectType.Employee, { code: 'NV012', fullName: 'Lê B' });

    expect(label).toBe('NV012 Lê B');
  });

  it('reads an entry by its number, or by its document number before it has one', () => {
    expect(
      readSubjectLabel(EAuditObjectType.JournalEntry, {
        entryNumber: 'BT-2027-00012',
        documentNumber: 'PC-001',
      }),
    ).toBe('BT-2027-00012');
    expect(
      readSubjectLabel(EAuditObjectType.JournalEntry, {
        entryNumber: null,
        documentNumber: 'PC-001',
      }),
    ).toBe('PC-001');
  });

  it('has no label for a kind that is not named, or for no values', () => {
    expect(readSubjectLabel(EAuditObjectType.Screen, { path: '/system/users' })).toBeNull();
    expect(readSubjectLabel(EAuditObjectType.Partner, null)).toBeNull();
  });
});
