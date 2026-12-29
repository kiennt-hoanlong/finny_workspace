import { composeOldCodes } from './partner-details.rules';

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
