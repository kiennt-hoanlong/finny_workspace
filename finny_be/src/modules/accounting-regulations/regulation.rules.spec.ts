import { EApiErrorCode, ERegulationTopic } from '@finny/shared';
import {
  findRegulationDeleteConflict,
  findRegulationFieldErrors,
  findRegulationLockedChange,
} from './regulation.rules';

const input = {
  documentNo: '01/2027/QC-HL',
  issuedOn: '2027-01-02',
  appliesFrom: '2027-01-02',
  topic: ERegulationTopic.Account,
  content: 'Mở tài khoản chi tiết 64171',
};

describe('regulation rules (FIN-02 UC 4.7, Quy chế)', () => {
  describe('findRegulationFieldErrors', () => {
    it('H02, E03: lets a regulation in when it starts the day it is issued, today', () => {
      expect(findRegulationFieldErrors(input, '2027-01-02')).toEqual([]);
    });

    it.each(['documentNo', 'content'] as const)(
      'R02, R07 (3c): refuses %s empty or only spaces',
      (field) => {
        expect(findRegulationFieldErrors({ ...input, [field]: '   ' }, '2027-01-05')).toEqual([
          { field, code: EApiErrorCode.FieldRequired, mentions: [] },
        ]);
      },
    );

    it.each(['issuedOn', 'appliesFrom', 'topic'] as const)(
      'R02 (3c): refuses %s missing',
      (field) => {
        const errors = findRegulationFieldErrors({ ...input, [field]: undefined }, '2027-01-05');
        expect(errors).toEqual([{ field, code: EApiErrorCode.FieldRequired, mentions: [] }]);
      },
    );

    it('R03 (3d): refuses an issue date after today', () => {
      expect(
        findRegulationFieldErrors(
          { ...input, issuedOn: '2027-01-03', appliesFrom: '2027-01-03' },
          '2027-01-02',
        ),
      ).toEqual([
        { field: 'issuedOn', code: EApiErrorCode.RegulationIssuedInFuture, mentions: [] },
      ]);
    });

    it('R04 (3e): refuses a start one day before the issue date', () => {
      expect(
        findRegulationFieldErrors({ ...input, appliesFrom: '2027-01-01' }, '2027-01-05'),
      ).toEqual([
        { field: 'appliesFrom', code: EApiErrorCode.RegulationAppliesBeforeIssued, mentions: [] },
      ]);
    });
  });

  describe('findRegulationLockedChange', () => {
    const current = { ...input };

    it('H04: lets every field change while nothing points at it', () => {
      expect(
        findRegulationLockedChange(current, false, {
          ...input,
          documentNo: '02/2027/QC-HL',
          topic: ERegulationTopic.Voucher,
          appliesFrom: '2027-02-01',
        }),
      ).toBeNull();
    });

    it('H05: lets the content change on a referenced one', () => {
      expect(
        findRegulationLockedChange(current, true, { ...input, content: 'Nội dung mới' }),
      ).toBeNull();
    });

    it.each([
      ['documentNo', '02/2027/QC-HL'],
      ['topic', ERegulationTopic.Voucher],
      ['appliesFrom', '2027-02-01'],
    ] as const)('R10 (QT-93 h): refuses %s changed on a referenced one', (field, value) => {
      expect(findRegulationLockedChange(current, true, { ...input, [field]: value })).toBe(
        EApiErrorCode.RegulationFieldLocked,
      );
    });

    it('E08: a number with spaces around is the same number', () => {
      expect(
        findRegulationLockedChange(current, true, { ...input, documentNo: ' 01/2027/QC-HL ' }),
      ).toBeNull();
    });
  });

  describe('findRegulationDeleteConflict', () => {
    it('H06: lets an unreferenced regulation go', () => {
      expect(
        findRegulationDeleteConflict('01/2027/QC-HL', { policyCount: 0, accountCodes: [] }),
      ).toBeNull();
    });

    it('R08 (3b): a policy choice points at it', () => {
      expect(
        findRegulationDeleteConflict('01/2027/QC-HL', { policyCount: 1, accountCodes: [] }),
      ).toEqual({ code: EApiErrorCode.RegulationReferencedByPolicy, mentions: ['01/2027/QC-HL'] });
    });

    it.each([
      ['R09', ['136'], ['01/2027/QC-HL', '136']],
      ['E54', ['336', '136'], ['01/2027/QC-HL', '136', '1']],
      ['R68', ['336', '1361', '136'], ['01/2027/QC-HL', '136', '2']],
    ])(
      '%s (3b, QT-34 b): names the first of the unlocked accounts and counts the rest',
      (_case, accountCodes, mentions) => {
        expect(
          findRegulationDeleteConflict('01/2027/QC-HL', { policyCount: 0, accountCodes }),
        ).toEqual({ code: EApiErrorCode.RegulationReferencedByAccount, mentions });
      },
    );

    it('E52 (issue #27): both point at it, the policy sentence goes first', () => {
      expect(
        findRegulationDeleteConflict('01/2027/QC-HL', { policyCount: 2, accountCodes: ['4132'] })
          ?.code,
      ).toBe(EApiErrorCode.RegulationReferencedByPolicy);
    });
  });
});
