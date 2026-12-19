import {
  composeFallbackOrder,
  findApprovalRights,
  isReminderDue,
  maySeeRequest,
  resolveApprovalDeciders,
} from './approval.rules';

const HL = 'hl';
const MD = 'md';
const fallback = [HL, MD];

describe('approval rules (FIN-21 UC 4.9)', () => {
  describe('composeFallbackOrder (FIN-01 QT-26.1c b)', () => {
    it('puts the root company first, then the others by code, active ones only', () => {
      expect(
        composeFallbackOrder([
          { id: 'z', code: 'ZZ', isRoot: false, isActive: true },
          { id: MD, code: 'MDR', isRoot: false, isActive: true },
          { id: 'off', code: 'AA', isRoot: false, isActive: false },
          { id: HL, code: 'HL', isRoot: true, isActive: true },
        ]),
      ).toEqual([HL, MD, 'z']);
    });
  });

  describe('resolveApprovalDeciders', () => {
    it('gives the request to the CEO of its company (QT-36.1 a, H40)', () => {
      expect(
        resolveApprovalDeciders(
          { companyId: HL, requesterId: 'ktt' },
          [
            { userId: 'tgd-hl', companyId: HL },
            { userId: 'gd-md', companyId: MD },
          ],
          fallback,
        ),
      ).toEqual({ companyId: HL, userIds: ['tgd-hl'] });
    });

    it('goes to Hoàn Long when Mindra has no active CEO (1b, E40b)', () => {
      expect(
        resolveApprovalDeciders(
          { companyId: MD, requesterId: 'ktt' },
          [{ userId: 'tgd-hl', companyId: HL }],
          fallback,
        ),
      ).toEqual({ companyId: HL, userIds: ['tgd-hl'] });
    });

    it('goes to the next company when Hoàn Long has none (1b, E40)', () => {
      expect(
        resolveApprovalDeciders(
          { companyId: HL, requesterId: 'ktt' },
          [{ userId: 'gd-md', companyId: MD }],
          fallback,
        ),
      ).toEqual({ companyId: MD, userIds: ['gd-md'] });
    });

    it('never gives a request to its requester: passes on to another CEO (QT-36.3 b, H45)', () => {
      expect(
        resolveApprovalDeciders(
          { companyId: HL, requesterId: 'tgd-hl' },
          [
            { userId: 'tgd-hl', companyId: HL },
            { userId: 'gd-md', companyId: MD },
          ],
          fallback,
        ),
      ).toEqual({ companyId: MD, userIds: ['gd-md'] });
    });

    it('keeps it at the company when another CEO of the same company is there', () => {
      expect(
        resolveApprovalDeciders(
          { companyId: HL, requesterId: 'tgd-hl' },
          [
            { userId: 'tgd-hl', companyId: HL },
            { userId: 'tgd2-hl', companyId: HL },
          ],
          fallback,
        ),
      ).toEqual({ companyId: HL, userIds: ['tgd2-hl'] });
    });

    it('finds nobody when the requester is the only CEO of the group (1c, R65)', () => {
      expect(
        resolveApprovalDeciders(
          { companyId: HL, requesterId: 'tgd-hl' },
          [{ userId: 'tgd-hl', companyId: HL }],
          fallback,
        ),
      ).toBeNull();
    });
  });

  describe('findApprovalRights', () => {
    const facts = {
      isPending: true,
      isCompanyActive: true,
      requesterId: 'ktt',
      deciderIds: ['tgd-hl'],
    };

    it('lets the decider confirm or reject, the requester only withdraw (4a, H32)', () => {
      expect(findApprovalRights(facts, 'tgd-hl')).toEqual({ canDecide: true, canWithdraw: false });
      expect(findApprovalRights(facts, 'ktt')).toEqual({ canDecide: false, canWithdraw: true });
      expect(findApprovalRights(facts, 'other')).toEqual({ canDecide: false, canWithdraw: false });
    });

    it('gives no button on a decided request (6c, R53)', () => {
      expect(findApprovalRights({ ...facts, isPending: false }, 'tgd-hl')).toEqual({
        canDecide: false,
        canWithdraw: false,
      });
    });

    it('gives no button while the company is inactive (6e, R54)', () => {
      expect(findApprovalRights({ ...facts, isCompanyActive: false }, 'ktt')).toEqual({
        canDecide: false,
        canWithdraw: false,
      });
    });
  });

  describe('isReminderDue (QT-38.2, every 5 days, Vietnam days)', () => {
    // 05/01/2027 09:00 in Vietnam.
    const createdAt = new Date('2027-01-05T02:00:00Z');
    const day = (date: string): Date => new Date(`${date}T01:00:00Z`);

    it('is not due on day 4 (E50), due on day 5 (H50)', () => {
      expect(isReminderDue({ createdAt, lastRemindedAt: null }, day('2027-01-09'), 5)).toBe(false);
      expect(isReminderDue({ createdAt, lastRemindedAt: null }, day('2027-01-10'), 5)).toBe(true);
    });

    it('is due again on day 10, not in between (E51)', () => {
      const lastRemindedAt = day('2027-01-10');
      expect(isReminderDue({ createdAt, lastRemindedAt }, day('2027-01-12'), 5)).toBe(false);
      expect(isReminderDue({ createdAt, lastRemindedAt }, day('2027-01-15'), 5)).toBe(true);
    });

    it('reminds once a day at most, even when run twice (E54)', () => {
      expect(
        isReminderDue({ createdAt, lastRemindedAt: day('2027-01-10') }, day('2027-01-10'), 5),
      ).toBe(false);
    });

    it('catches up a missed run once, then keeps the multiples (E56)', () => {
      expect(isReminderDue({ createdAt, lastRemindedAt: null }, day('2027-01-11'), 5)).toBe(true);
      const lastRemindedAt = day('2027-01-11');
      expect(isReminderDue({ createdAt, lastRemindedAt }, day('2027-01-14'), 5)).toBe(false);
      expect(isReminderDue({ createdAt, lastRemindedAt }, day('2027-01-15'), 5)).toBe(true);
    });
  });
});

describe('maySeeRequest (FIN-21 4.9 bước 4)', () => {
  const facts = { requesterId: 'ktt', decidedById: null, deciderIds: ['tgd-hl', 'tgd2-hl'] };

  it('shows the request to its requester and to whoever may decide it, at any status (E45, M9)', () => {
    expect(maySeeRequest(facts, 'ktt')).toBe(true);
    expect(maySeeRequest(facts, 'tgd2-hl')).toBe(true);
    expect(maySeeRequest({ ...facts, decidedById: 'tgd-hl' }, 'tgd2-hl')).toBe(true);
  });

  it('shows it to the one who decided it, even once they no longer could', () => {
    expect(maySeeRequest({ ...facts, decidedById: 'old-ceo', deciderIds: [] }, 'old-ceo')).toBe(
      true,
    );
  });

  it('hides it from anyone else (E42, R55)', () => {
    expect(maySeeRequest(facts, 'gd-md')).toBe(false);
  });
});
