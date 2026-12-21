import { EApiErrorCode } from '@finny/shared';
import { decidePostingLock, findRegulationCompanyId } from './account-regulation.rules';

describe('account rules on regulations (FIN-02 UC 4.2, QT-11 c, QT-12)', () => {
  describe('decidePostingLock', () => {
    it('leaves the lock as it is when the form does not touch it', () => {
      expect(decidePostingLock(true, undefined, undefined)).toEqual({ kind: 'NONE' });
      expect(decidePostingLock(true, true, undefined)).toEqual({ kind: 'NONE' });
    });

    it('locks without a regulation, and forgets the one of the last unlock', () => {
      expect(decidePostingLock(false, true, undefined)).toEqual({ kind: 'LOCK' });
    });

    it('H53: unlocks on the regulation chosen', () => {
      expect(decidePostingLock(true, false, 'qc-1')).toEqual({
        kind: 'UNLOCK',
        regulationId: 'qc-1',
      });
    });

    it('R60 (3a): an unlock without a regulation is refused', () => {
      expect(decidePostingLock(true, false, null)).toEqual({
        kind: 'REFUSED',
        code: EApiErrorCode.AccountUnlockRegulationRequired,
      });
    });

    it('an account that is not locked has nothing to unlock', () => {
      expect(decidePostingLock(false, false, undefined)).toEqual({ kind: 'NONE' });
    });
  });

  describe('findRegulationCompanyId', () => {
    it('H53, R61 (QT-63 f): a shared account rests on a regulation of Hoàn Long', () => {
      expect(findRegulationCompanyId(null, 'hl')).toBe('hl');
    });

    it('E50, R62: an own account rests on a regulation of its company', () => {
      expect(findRegulationCompanyId('md', 'hl')).toBe('md');
    });
  });
});
