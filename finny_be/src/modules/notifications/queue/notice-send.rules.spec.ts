import { ENoticeReason, ENoticeStatus } from '@finny/shared';
import {
  decideAfterSend,
  decideBeforeAutoSend,
  decideBeforeManualSend,
  INoticeProgress,
  INoticeRecipientState,
  releaseHeld,
  toResendResult,
  waitForLark,
} from './notice-send.rules';
import { INoticeSettings } from './notice-settings';

const MINUTE = 60_000;
const SETTINGS: INoticeSettings = {
  retryLimit: 3,
  retryMs: 5 * MINUTE,
  unknownMs: 55 * MINUTE,
  pauseAfterFailures: 3,
  pauseWarningMs: 15 * MINUTE,
  probeMs: MINUTE,
  waitingMs: 24 * 60 * MINUTE,
  lockedMs: 14 * 24 * 60 * MINUTE,
  resendBatchSize: 50,
  retentionYears: 10,
};
// 09:30 in Viet Nam.
const at = (time: string): Date => new Date(`2027-06-10T${time}:00+07:00`);
const CREATED = at('09:30');
const ACTIVE: INoticeRecipientState = { isLocked: false, lockedAt: null, hasResigned: false };
const waiting = (over: Partial<INoticeProgress> = {}): INoticeProgress => ({
  status: ENoticeStatus.Waiting,
  reason: null,
  autoRetries: 0,
  firstSilentAt: null,
  deadlineAt: new Date(CREATED.getTime() + SETTINGS.waitingMs),
  heldSince: null,
  ...over,
});
const first = { mode: 'first' as const, now: CREATED, pauseReason: null };

describe('a send that Lark took', () => {
  it('makes the notice sent, with the time and the id of the message, and no reason', () => {
    const { patch, shouldAlert } = decideAfterSend(
      waiting({ status: ENoticeStatus.Retrying, reason: ENoticeReason.DeliveryUnknown }),
      { outcome: 'accepted', providerMessageId: 'om_8f2c41d7' },
      first,
      SETTINGS,
    );

    expect(patch).toEqual({
      status: ENoticeStatus.Sent,
      reason: null,
      sentAt: CREATED,
      providerMessageId: 'om_8f2c41d7',
      nextAttemptAt: null,
    });
    expect(shouldAlert).toBe(false);
  });
});

describe('a failure of the notice alone', () => {
  const refused = { outcome: 'refused' as const, reason: ENoticeReason.RecipientNotFound };

  it('fails the notice at once, is not sent again, and an administrator is told', () => {
    expect(decideAfterSend(waiting(), refused, first, SETTINGS)).toEqual({
      patch: {
        status: ENoticeStatus.Failed,
        reason: ENoticeReason.RecipientNotFound,
        nextAttemptAt: null,
      },
      shouldAlert: true,
    });
  });

  it('tells no administrator again after a press of "Gửi lại"', () => {
    const { shouldAlert } = decideAfterSend(
      waiting({ status: ENoticeStatus.Failed }),
      refused,
      { ...first, mode: 'manual' },
      SETTINGS,
    );

    expect(shouldAlert).toBe(false);
  });
});

describe('a notice Lark could not be reached for', () => {
  it('is sent again five minutes later, as often as it takes, and says so', () => {
    const { patch, shouldAlert } = decideAfterSend(
      waiting(),
      { outcome: 'unreachable' },
      first,
      SETTINGS,
    );

    expect(patch).toEqual({
      status: ENoticeStatus.Retrying,
      reason: ENoticeReason.LarkUnreachable,
      nextAttemptAt: at('09:35'),
    });
    expect(shouldAlert).toBe(false);
  });

  it('keeps saying that Lark once left it unanswered', () => {
    const { patch } = decideAfterSend(
      waiting({ status: ENoticeStatus.Retrying, firstSilentAt: CREATED }),
      { outcome: 'unreachable' },
      { mode: 'retry', now: at('09:35'), pauseReason: null },
      SETTINGS,
    );

    expect(patch.reason).toBe(ENoticeReason.DeliveryUnknown);
  });

  it.each([
    ['first', ENoticeReason.LarkSilent],
    ['probe', ENoticeReason.LarkSilent],
    ['probe', ENoticeReason.LarkBadCredentials],
    ['manual', ENoticeReason.LarkSilent],
  ] as const)('names why sending is paused, once it is (%s, %s)', (mode, pauseReason) => {
    const { patch } = decideAfterSend(
      waiting(),
      { outcome: 'unreachable' },
      { mode, now: CREATED, pauseReason },
      SETTINGS,
    );

    expect(patch).toMatchObject({ status: ENoticeStatus.Retrying, reason: pauseReason });
  });
});

describe('a notice Lark did not answer (FIN-04 UC-01 A5)', () => {
  const silent = { outcome: 'silent' as const };

  it('09:30 without an answer: sent again at 09:35, the retries not yet counted', () => {
    const { patch, shouldAlert } = decideAfterSend(waiting(), silent, first, SETTINGS);

    expect(patch).toEqual({
      status: ENoticeStatus.Retrying,
      reason: ENoticeReason.DeliveryUnknown,
      firstSilentAt: CREATED,
      autoRetries: 0,
      nextAttemptAt: at('09:35'),
    });
    expect(shouldAlert).toBe(false);
  });

  it('09:35 and 09:40 without an answer: the first and the second retry', () => {
    const afterFirst = waiting({ status: ENoticeStatus.Retrying, firstSilentAt: CREATED });
    const second = decideAfterSend(
      afterFirst,
      silent,
      { mode: 'retry', now: at('09:35'), pauseReason: null },
      SETTINGS,
    );
    const third = decideAfterSend(
      { ...afterFirst, autoRetries: 1 },
      silent,
      { mode: 'retry', now: at('09:40'), pauseReason: null },
      SETTINGS,
    );

    expect(second.patch).toMatchObject({ autoRetries: 1, nextAttemptAt: at('09:40') });
    expect(third.patch).toMatchObject({ autoRetries: 2, nextAttemptAt: at('09:45') });
  });

  it('09:45, the third retry, still nothing while Lark takes other notices: failed, an administrator is told', () => {
    const { patch, shouldAlert } = decideAfterSend(
      waiting({ status: ENoticeStatus.Retrying, firstSilentAt: CREATED, autoRetries: 2 }),
      silent,
      { mode: 'retry', now: at('09:45'), pauseReason: null },
      SETTINGS,
    );

    expect(patch).toMatchObject({
      status: ENoticeStatus.Failed,
      reason: ENoticeReason.DeliveryUnknown,
      autoRetries: 3,
      nextAttemptAt: null,
    });
    expect(shouldAlert).toBe(true);
  });

  it('a third retry that pauses sending does not fail the notice: Lark takes nothing at all', () => {
    const { patch, shouldAlert } = decideAfterSend(
      waiting({ status: ENoticeStatus.Retrying, firstSilentAt: CREATED, autoRetries: 2 }),
      silent,
      { mode: 'retry', now: at('09:45'), pauseReason: ENoticeReason.LarkSilent },
      SETTINGS,
    );

    expect(patch.status).toBe(ENoticeStatus.Retrying);
    expect(shouldAlert).toBe(false);
  });

  it('a try made while paused is not counted as a retry', () => {
    const { patch } = decideAfterSend(
      waiting({ status: ENoticeStatus.Retrying, firstSilentAt: CREATED, autoRetries: 1 }),
      silent,
      { mode: 'probe', now: at('09:50'), pauseReason: ENoticeReason.LarkSilent },
      SETTINGS,
    );

    expect(patch).toMatchObject({ status: ENoticeStatus.Retrying, autoRetries: 1 });
  });

  it('55 minutes after the first silence: failed, whatever the number of retries, and an administrator is told', () => {
    const { patch, shouldAlert } = decideAfterSend(
      waiting({ status: ENoticeStatus.Retrying, firstSilentAt: CREATED, autoRetries: 0 }),
      silent,
      { mode: 'probe', now: at('10:25'), pauseReason: ENoticeReason.LarkSilent },
      SETTINGS,
    );

    expect(patch).toMatchObject({
      status: ENoticeStatus.Failed,
      reason: ENoticeReason.DeliveryUnknown,
    });
    expect(shouldAlert).toBe(true);
  });

  it('after a press of "Gửi lại": stays failed with the reason of this send, nobody is told again', () => {
    const now = at('14:00');
    expect(
      decideAfterSend(
        waiting({ status: ENoticeStatus.Failed, reason: ENoticeReason.RecipientNotFound }),
        silent,
        { mode: 'manual', now, pauseReason: null },
        SETTINGS,
      ),
    ).toEqual({
      patch: {
        status: ENoticeStatus.Failed,
        reason: ENoticeReason.DeliveryUnknown,
        firstSilentAt: now,
        nextAttemptAt: null,
      },
      shouldAlert: false,
    });
  });
});

describe('a general failure of Lark', () => {
  it('leaves a tried notice "Đang tự gửi lại" with the name of the failure, due as soon as Lark works', () => {
    const { patch, shouldAlert } = decideAfterSend(
      waiting(),
      { outcome: 'general', reason: ENoticeReason.LarkBadCredentials },
      first,
      SETTINGS,
    );

    expect(patch).toEqual({
      status: ENoticeStatus.Retrying,
      reason: ENoticeReason.LarkBadCredentials,
      nextAttemptAt: CREATED,
    });
    expect(shouldAlert).toBe(false);
  });

  it('leaves a notice never tried "Chờ gửi" (E1)', () => {
    expect(waitForLark(waiting(), ENoticeReason.LarkNotConfigured, CREATED, false)).toEqual({
      status: ENoticeStatus.Waiting,
      reason: ENoticeReason.LarkNotConfigured,
      nextAttemptAt: CREATED,
    });
  });
});

describe('before a notice is sent on its own', () => {
  it('goes on when nothing stands in the way', () => {
    expect(decideBeforeAutoSend(waiting(), ACTIVE, at('09:31'), SETTINGS)).toBeNull();
  });

  it('fails after 24 hours with "Chờ gửi quá 24 giờ", and nobody is told of each', () => {
    const now = new Date(CREATED.getTime() + SETTINGS.waitingMs);

    expect(decideBeforeAutoSend(waiting(), ACTIVE, now, SETTINGS)).toEqual({
      patch: {
        status: ENoticeStatus.Failed,
        reason: ENoticeReason.WaitedTooLong,
        nextAttemptAt: null,
      },
      shouldAlert: false,
    });
  });

  it('keeps the reason of a notice Lark left unanswered when the 24 hours pass', () => {
    const now = new Date(CREATED.getTime() + SETTINGS.waitingMs);
    const decision = decideBeforeAutoSend(
      waiting({ firstSilentAt: CREATED }),
      ACTIVE,
      now,
      SETTINGS,
    );

    expect(decision?.patch.reason).toBe(ENoticeReason.DeliveryUnknown);
  });

  it('is sent no more to someone who resigned everywhere', () => {
    const decision = decideBeforeAutoSend(
      waiting(),
      { ...ACTIVE, hasResigned: true },
      at('09:31'),
      SETTINGS,
    );

    expect(decision?.patch).toMatchObject({
      status: ENoticeStatus.Stopped,
      reason: ENoticeReason.RecipientGone,
    });
    expect(decision?.shouldAlert).toBe(false);
  });

  it('waits for a recipient locked less than 14 days, from the moment of the lock', () => {
    const lockedAt = at('09:00');

    expect(
      decideBeforeAutoSend(
        waiting(),
        { ...ACTIVE, isLocked: true, lockedAt },
        at('09:31'),
        SETTINGS,
      ),
    ).toEqual({
      patch: { reason: ENoticeReason.RecipientLocked, heldSince: lockedAt, nextAttemptAt: null },
      shouldAlert: false,
    });
  });

  it('is sent no more to a recipient locked for 14 days', () => {
    const lockedAt = new Date(at('09:31').getTime() - SETTINGS.lockedMs);
    const decision = decideBeforeAutoSend(
      waiting(),
      { ...ACTIVE, isLocked: true, lockedAt },
      at('09:31'),
      SETTINGS,
    );

    expect(decision?.patch.status).toBe(ENoticeStatus.Stopped);
  });

  it('fails a notice Lark left unanswered 55 minutes ago, and an administrator is told', () => {
    expect(
      decideBeforeAutoSend(waiting({ firstSilentAt: CREATED }), ACTIVE, at('10:25'), SETTINGS),
    ).toEqual({
      patch: {
        status: ENoticeStatus.Failed,
        reason: ENoticeReason.DeliveryUnknown,
        nextAttemptAt: null,
      },
      shouldAlert: true,
    });
  });
});

describe('before a press of "Gửi lại" sends (FIN-04 UC-02 A7, A8)', () => {
  it('goes on for an active recipient', () => {
    expect(decideBeforeManualSend(ACTIVE, at('09:31'), SETTINGS)).toBeNull();
  });

  it('stops the notice of someone who resigned, or is locked for 14 days', () => {
    const decision = decideBeforeManualSend(
      { ...ACTIVE, hasResigned: true },
      at('09:31'),
      SETTINGS,
    );

    expect(decision?.patch.status).toBe(ENoticeStatus.Stopped);
    expect(decision?.result).toEqual({ result: 'stopped' });
  });

  it('sends nothing and changes nothing while the recipient is locked', () => {
    expect(
      decideBeforeManualSend(
        { ...ACTIVE, isLocked: true, lockedAt: at('09:00') },
        at('09:31'),
        SETTINGS,
      ),
    ).toEqual({ patch: {}, result: { result: 'locked' } });
  });
});

describe('what the person who pressed "Gửi lại" is told', () => {
  it.each([
    [{ outcome: 'accepted', providerMessageId: 'om_1' } as const, false, { result: 'sent' }],
    [
      { outcome: 'refused', reason: ENoticeReason.Rejected } as const,
      false,
      { result: 'failed', reason: ENoticeReason.Rejected },
    ],
    [
      { outcome: 'silent' } as const,
      false,
      { result: 'failed', reason: ENoticeReason.DeliveryUnknown },
    ],
    [
      { outcome: 'general', reason: ENoticeReason.LarkBadCredentials } as const,
      true,
      { result: 'waiting', isPaused: true },
    ],
    [{ outcome: 'unreachable' } as const, false, { result: 'waiting', isPaused: false }],
    [{ outcome: 'unreachable' } as const, true, { result: 'waiting', isPaused: true }],
  ])('%j', (delivery, isPaused, expected) => {
    expect(toResendResult(delivery, isPaused)).toEqual(expected);
  });
});

describe('a recipient unlocked within the 14 days', () => {
  const heldSince = at('10:00');

  it('is sent to at once, and the time locked does not count towards the 24 hours', () => {
    const held = waiting({ heldSince, reason: ENoticeReason.RecipientLocked });
    const now = at('12:00');

    expect(releaseHeld(held, now, SETTINGS)).toEqual({
      patch: {
        reason: null,
        heldSince: null,
        deadlineAt: new Date(held.deadlineAt.getTime() + 2 * 60 * MINUTE),
        nextAttemptAt: now,
      },
      shouldAlert: false,
    });
  });

  it('fails a notice Lark left unanswered more than 55 minutes ago: that time is real time', () => {
    const { patch, shouldAlert } = releaseHeld(
      waiting({ heldSince, firstSilentAt: CREATED, status: ENoticeStatus.Retrying }),
      at('12:00'),
      SETTINGS,
    );

    expect(patch).toMatchObject({
      status: ENoticeStatus.Failed,
      reason: ENoticeReason.DeliveryUnknown,
      heldSince: null,
    });
    expect(shouldAlert).toBe(true);
  });
});
