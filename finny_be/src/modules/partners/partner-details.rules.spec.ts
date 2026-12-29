import { EPartnerSource } from '@finny/shared';
import { composeOldCodes, findImportOrigin } from './partner-details.rules';

describe('findImportOrigin', () => {
  const createdAt = new Date('2027-01-06T01:05:00.000Z');
  const importRows = [
    { import: { id: 'im-1', fileName: 'DanhBa.xlsx', externalSystem: null, createdAt } },
  ];

  it('names the import by its file, a sync run by the outside system', () => {
    const synced = [
      { import: { id: 'im-2', fileName: null, externalSystem: 'MISA AMIS', createdAt } },
    ];

    expect(findImportOrigin({ source: EPartnerSource.Excel, importRows })).toEqual({
      id: 'im-1',
      name: 'DanhBa.xlsx',
      createdAt: '2027-01-06T01:05:00.000Z',
    });
    expect(findImportOrigin({ source: EPartnerSource.Excel, importRows: synced })?.name).toBe(
      'MISA AMIS',
    );
  });

  it('gives none for a partner added otherwise, though a row was linked to it since', () => {
    expect(findImportOrigin({ source: EPartnerSource.Manual, importRows })).toBeNull();
    expect(findImportOrigin({ source: EPartnerSource.Excel, importRows: [] })).toBeNull();
  });
});

describe('composeOldCodes', () => {
  const merged = { id: 'p-31', code: 'DT00131', name: 'Cty Minh An' };

  it('lists the codes before each change, newest first, then those of the partners merged', () => {
    const codeChanges = [
      { id: 'cc-2', oldCode: 'DT00126' },
      { id: 'cc-1', oldCode: 'NCC-07' },
    ];

    expect(composeOldCodes({ code: 'DT00200', codeChanges, mergedFrom: [merged] })).toEqual([
      { code: 'DT00126', codeChangeId: 'cc-2', mergedPartner: null },
      { code: 'NCC-07', codeChangeId: 'cc-1', mergedPartner: null },
      { code: 'DT00131', codeChangeId: null, mergedPartner: merged },
    ]);
  });

  it('gives a code changed away from twice its last request, and leaves out the present one', () => {
    // A to B, B to A, A to C, then C to B again.
    const codeChanges = [
      { id: 'cc-4', oldCode: 'C' },
      { id: 'cc-3', oldCode: 'A' },
      { id: 'cc-2', oldCode: 'B' },
      { id: 'cc-1', oldCode: 'A' },
    ];

    expect(
      composeOldCodes({ code: 'B', codeChanges, mergedFrom: [] }).map((oldCode) => [
        oldCode.code,
        oldCode.codeChangeId,
      ]),
    ).toEqual([
      ['C', 'cc-4'],
      ['A', 'cc-3'],
    ]);
  });
});
