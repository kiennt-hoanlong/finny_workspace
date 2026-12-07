import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { TEnv } from '../../config/env.schema';
import { FakeRedis } from '../../testing/fake-redis';
import { ILoginAttempt, LoginAttemptsService } from './login-attempts.service';

const MAX_ATTEMPTS = 3;
const LOCK_MINUTES = 15;
const LOCK_SECONDS = LOCK_MINUTES * 60;
const settings: Partial<TEnv> = {
  LOGIN_MAX_ATTEMPTS: MAX_ATTEMPTS,
  LOGIN_LOCK_MINUTES: LOCK_MINUTES,
};
const config = {
  get: (key: keyof TEnv) => settings[key],
} as unknown as ConfigService<TEnv, true>;

const email = 'ada@example.com';
const otherEmail = 'grace@example.com';

/** A try that may check the password, with more tries left after it. */
const FREE: ILoginAttempt = { lockedFor: 0, locksOnFailure: 0 };
/** The last try: the password is checked, and a wrong one locks the address. */
const LAST: ILoginAttempt = { lockedFor: 0, locksOnFailure: LOCK_SECONDS };
/** Every try the maximum allows, taken one after the other. */
const ALL_TRIES: ILoginAttempt[] = [FREE, FREE, LAST];

const lockedFor = (seconds: number): ILoginAttempt => ({ lockedFor: seconds, locksOnFailure: 0 });

describe('LoginAttemptsService', () => {
  let now: number;
  let redis: FakeRedis;
  let service: LoginAttemptsService;

  const advance = (seconds: number): void => {
    now += seconds * 1000;
  };
  /** Takes `times` tries one after the other and returns what each one was told. */
  const take = async (address: string, times: number): Promise<ILoginAttempt[]> => {
    const answers: ILoginAttempt[] = [];
    for (let attempt = 0; attempt < times; attempt += 1) {
      answers.push(await service.begin(address));
    }
    return answers;
  };

  beforeEach(() => {
    now = Date.parse('2026-01-01T00:00:00.000Z');
    redis = new FakeRedis(() => now);
    service = new LoginAttemptsService(redis as unknown as Redis, config);
  });

  it('lets LOGIN_MAX_ATTEMPTS tries through and tells the last one that a wrong password locks', async () => {
    expect(await take(email, MAX_ATTEMPTS)).toEqual(ALL_TRIES);
  });

  it('refuses every try past the maximum and says how many seconds of the lock are left', async () => {
    await take(email, MAX_ATTEMPTS);

    expect(await service.begin(email)).toEqual(lockedFor(LOCK_SECONDS));

    advance(100);
    expect(await service.begin(email)).toEqual(lockedFor(LOCK_SECONDS - 100));
  });

  it('says one second, not a whole new lock, in the last half second that Redis rounds down to 0', async () => {
    await take(email, MAX_ATTEMPTS);

    advance(LOCK_SECONDS - 0.4);

    expect(await service.begin(email)).toEqual(lockedFor(1));
  });

  it('lets exactly LOGIN_MAX_ATTEMPTS of a burst of simultaneous tries through', async () => {
    const answers = await Promise.all(
      Array.from({ length: MAX_ATTEMPTS + 3 }, () => service.begin(email)),
    );

    // The tries are counted before any password is checked, so a burst cannot outrun the limit.
    expect(answers.filter((answer) => answer.lockedFor === 0)).toHaveLength(MAX_ATTEMPTS);
    expect(answers.filter((answer) => answer.lockedFor > 0)).toHaveLength(3);
    expect(answers.filter((answer) => answer.locksOnFailure > 0)).toEqual([LAST]);
  });

  it('keeps the lock for LOGIN_LOCK_MINUTES counted from the last try, not from the first', async () => {
    await take(email, 1);
    advance(LOCK_SECONDS - 60);
    await take(email, MAX_ATTEMPTS - 1);

    // Two minutes later the first try is more than LOGIN_LOCK_MINUTES old. The lock still holds.
    advance(120);
    expect(await service.begin(email)).toEqual(lockedFor(LOCK_SECONDS - 120));

    advance(LOCK_SECONDS - 121);
    expect(await service.begin(email)).toEqual(lockedFor(1));

    advance(1);
    expect(await service.begin(email)).toEqual(FREE);
  });

  it('gives the address all its tries again once the lock has run out', async () => {
    await take(email, MAX_ATTEMPTS + 1);

    advance(LOCK_SECONDS);

    expect(await take(email, MAX_ATTEMPTS)).toEqual(ALL_TRIES);
  });

  it('does not make the lock longer when a try is refused during it', async () => {
    await take(email, MAX_ATTEMPTS);

    advance(LOCK_SECONDS - 10);
    expect(await service.begin(email)).toEqual(lockedFor(10));

    advance(10);
    expect(await service.begin(email)).toEqual(FREE);
  });

  it('forgets tries LOGIN_LOCK_MINUTES after the first one, however recent the last one is', async () => {
    await take(email, 1);
    advance(LOCK_SECONDS - 60);
    await take(email, MAX_ATTEMPTS - 2);

    advance(60);

    // A window that restarted on the second try would still count it here.
    expect(await take(email, MAX_ATTEMPTS)).toEqual(ALL_TRIES);
  });

  it('reset gives every try back at once, as after a right password on the last try', async () => {
    await take(email, MAX_ATTEMPTS);

    await service.reset(email);

    expect(await take(email, MAX_ATTEMPTS)).toEqual(ALL_TRIES);
  });

  it('counts each address on its own', async () => {
    await take(email, MAX_ATTEMPTS + 1);

    expect(await take(otherEmail, MAX_ATTEMPTS)).toEqual(ALL_TRIES);
  });

  it('never sends the address itself to Redis: its key carries a hash', async () => {
    await take(email, MAX_ATTEMPTS + 1);
    await service.reset(email);

    const sent = redis.commands.flat();
    expect(sent).not.toHaveLength(0);
    expect(sent.filter((argument) => argument.includes(email))).toEqual([]);
  });

  describe('when Redis cannot count the try', () => {
    type TReplies = [Error | null, unknown][] | null;

    /** A client whose transaction answers `replies`, whatever was queued. */
    const redisAnswering = (replies: TReplies): Redis => {
      const transaction = {
        incr: () => transaction,
        expire: () => transaction,
        ttl: () => transaction,
        exec: () => Promise.resolve(replies),
      };
      return { multi: () => transaction } as unknown as Redis;
    };
    const cases: [string, TReplies][] = [
      [
        'a command of the transaction failed',
        [
          [new Error('READONLY You cannot write against a read only replica'), null],
          [null, 0],
          [null, -2],
        ],
      ],
      ['the transaction was discarded', null],
    ];

    // An uncounted try that went on to the password check would be a try without a limit.
    it.each(cases)('fails instead of letting the try through: %s', async (_case, replies) => {
      const broken = new LoginAttemptsService(redisAnswering(replies), config);

      await expect(broken.begin(email)).rejects.toBeInstanceOf(Error);
    });
  });
});
