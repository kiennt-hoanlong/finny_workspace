import { EApiErrorCode, EPartnerStatus } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import {
  findMergeRefusal,
  IMergeBankAccount,
  IMergeCandidate,
  IMergeMembership,
  planMergeCopies,
} from './partner-merge.rules';

const candidate = (id: string, change: Partial<IMergeCandidate> = {}): IMergeCandidate => ({
  id,
  status: EPartnerStatus.Active,
  internalCompanyId: null,
  groups: [],
  bankAccounts: [],
  codeChanges: [],
  ...change,
});

const member = (groupId: string, isActive = true): IMergeMembership => ({
  groupId,
  group: { isActive },
});

const account = (bankId: string, accountNo: string, branch: string | null = null) =>
  ({ bankId, accountNo, branch, accountHolder: null, isActive: true }) satisfies IMergeBankAccount;

describe('partner merge rules', () => {
  describe('findMergeRefusal', () => {
    it('lets active and inactive partners merge, into one of our own companies too', () => {
      const kept = candidate('kept', { internalCompanyId: 'mindra' });
      const sources = [candidate('a'), candidate('b', { status: EPartnerStatus.Inactive })];

      expect(findMergeRefusal(kept, sources)).toBeNull();
    });

    it.each([
      [
        'the partner kept is merged',
        candidate('kept', { status: EPartnerStatus.Merged }),
        [candidate('a')],
        EApiErrorCode.PartnerMerged,
      ],
      [
        'a source is merged',
        candidate('kept'),
        [candidate('a'), candidate('b', { status: EPartnerStatus.Merged })],
        EApiErrorCode.PartnerMerged,
      ],
      [
        'a source is one of our own companies',
        candidate('kept'),
        [candidate('a', { internalCompanyId: 'mindra' })],
        EApiErrorCode.PartnerMergeInvalid,
      ],
      [
        'a source waits for a code change',
        candidate('kept'),
        [candidate('a', { codeChanges: [{ id: 'change-1' }] })],
        EApiErrorCode.PartnerCodeChangePending,
      ],
    ])('refuses when %s', (_case, target, sources, code) => {
      const refusal = findMergeRefusal(target, sources);

      expect(refusal?.getStatus()).toBe(HttpStatus.CONFLICT);
      expect(refusal?.code).toBe(code);
    });
  });

  describe('planMergeCopies', () => {
    it('copies the active groups and the bank accounts the partner kept lacks, each once', () => {
      const kept = candidate('kept', {
        groups: [member('vpp')],
        bankAccounts: [account('vcb', '0011')],
      });
      const sources = [
        candidate('a', {
          groups: [member('vpp'), member('daily'), member('closed', false)],
          bankAccounts: [account('vcb', '0011', 'Hà Nội'), account('vcb', '0022')],
        }),
        candidate('b', {
          groups: [member('daily'), member('nhap-khau')],
          bankAccounts: [account('vcb', '0022', 'TP.HCM'), account('acb', '0011')],
        }),
      ];

      expect(planMergeCopies(kept, sources)).toEqual({
        groupIds: ['daily', 'nhap-khau'],
        bankAccounts: [account('vcb', '0022'), account('acb', '0011')],
      });
    });

    it('copies nothing the partner kept already has', () => {
      const kept = candidate('kept', {
        groups: [member('daily', false)],
        bankAccounts: [account('vcb', '0011')],
      });
      const source = candidate('a', {
        groups: [member('daily', false)],
        bankAccounts: [account('vcb', '0011')],
      });

      expect(planMergeCopies(kept, [source])).toEqual({ groupIds: [], bankAccounts: [] });
    });
  });
});
