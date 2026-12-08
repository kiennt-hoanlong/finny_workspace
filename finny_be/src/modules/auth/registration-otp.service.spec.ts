import { EApiErrorCode } from '@finny/shared';
import { HttpException, HttpStatus, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { AppException } from '../../common/exceptions/app.exception';
import { TEnv } from '../../config/env.schema';
import { IMailMessage, MailService } from '../../mail/mail.service';
import { FakeRedis } from '../../testing/fake-redis';
import { UserCredentialsService } from '../users/user-credentials.service';
import { RegistrationOtpService } from './registration-otp.service';

const TTL_MINUTES = 10;
const COOLDOWN_SECONDS = 60;
const MAX_ATTEMPTS = 3;
const settings: Partial<TEnv> = {
  OTP_TTL_MINUTES: TTL_MINUTES,
  OTP_RESEND_COOLDOWN_SECONDS: COOLDOWN_SECONDS,
  OTP_MAX_ATTEMPTS: MAX_ATTEMPTS,
};

const email = 'ada@example.com';
const otherEmail = 'grace@example.com';

/** The one answer for every code that is not accepted, whatever the reason. */
const INVALID = { code: EApiErrorCode.OtpInvalid, status: HttpStatus.BAD_REQUEST };

interface IRefusal {
  code: EApiErrorCode;
  status: number;
  retryAfterSeconds?: number;
}

/** The business rule a call was refused with, or undefined if it failed any other way. */
const refusalOf = async (action: Promise<unknown>): Promise<IRefusal | undefined> => {
  const error: unknown = await action.then(
    () => undefined,
    (caught: unknown) => caught,
  );
  return error instanceof AppException
    ? {
        code: error.code,
        status: error.getStatus(),
        retryAfterSeconds: error.retryAfterSeconds,
      }
    : undefined;
};

const wrongCodeFor = (code: string): string => (code === '000000' ? '111111' : '000000');

describe('RegistrationOtpService', () => {
  let now: number;
  let redis: FakeRedis;
  let emailExists: jest.Mock<Promise<boolean>, [string]>;
  let send: jest.Mock<Promise<void>, [IMailMessage]>;
  let service: RegistrationOtpService;

  const advance = (seconds: number): void => {
    now += seconds * 1000;
  };
  /** The code of the most recent mail, as its reader would find it in the text. */
  const mailedCode = (): string => {
    const code = /\b\d{6}\b/.exec(send.mock.calls.at(-1)?.[0].text ?? '')?.[0];
    if (!code) {
      throw new Error('No mail with a six-digit code was sent');
    }
    return code;
  };
  const requestCode = async (address = email): Promise<string> => {
    await service.request(address);
    return mailedCode();
  };

  beforeEach(() => {
    now = Date.parse('2026-01-01T00:00:00.000Z');
    redis = new FakeRedis(() => now);
    emailExists = jest.fn<Promise<boolean>, [string]>().mockResolvedValue(false);
    send = jest.fn<Promise<void>, [IMailMessage]>().mockResolvedValue(undefined);
    service = new RegistrationOtpService(
      redis as unknown as Redis,
      { emailExists } as unknown as UserCredentialsService,
      { send } as unknown as MailService,
      { get: (key: keyof TEnv) => settings[key] } as unknown as ConfigService<TEnv, true>,
    );
  });

  afterEach(() => jest.restoreAllMocks());

  describe('request', () => {
    it('mails a six-digit code to the address that asked', async () => {
      const code = await requestCode();

      expect(code).toMatch(/^\d{6}$/);
      expect(send).toHaveBeenCalledTimes(1);
      expect(send.mock.calls[0]?.[0].to).toBe(email);
    });

    it('refuses an address that already has an account and sends no mail', async () => {
      emailExists.mockResolvedValue(true);

      await expect(refusalOf(service.request(email))).resolves.toEqual({
        code: EApiErrorCode.EmailTaken,
        status: HttpStatus.CONFLICT,
      });
      expect(send).not.toHaveBeenCalled();
    });

    it('refuses a second request inside the cooldown, says how long to wait and sends no second mail', async () => {
      await service.request(email);
      advance(20);

      await expect(refusalOf(service.request(email))).resolves.toEqual({
        code: EApiErrorCode.OtpCooldown,
        status: HttpStatus.TOO_MANY_REQUESTS,
        retryAfterSeconds: COOLDOWN_SECONDS - 20,
      });
      expect(send).toHaveBeenCalledTimes(1);
    });

    it('leaves the code already mailed usable when it refuses a second request', async () => {
      const code = await requestCode();

      await refusalOf(service.request(email));

      await expect(service.verify(email, code)).resolves.toBeUndefined();
    });

    it('mails a new code once the cooldown has passed', async () => {
      await service.request(email);
      advance(COOLDOWN_SECONDS);

      const code = await requestCode();

      expect(send).toHaveBeenCalledTimes(2);
      await expect(service.verify(email, code)).resolves.toBeUndefined();
    });

    it('keeps the cooldown and the code per address', async () => {
      const code = await requestCode();

      await expect(service.request(otherEmail)).resolves.toBeUndefined();
      expect(send).toHaveBeenCalledTimes(2);
      // The code mailed to the second address did not replace the first one.
      await expect(service.verify(email, code)).resolves.toBeUndefined();
    });

    describe('when the mail cannot be sent', () => {
      beforeEach(() => {
        jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
        send.mockRejectedValueOnce(new Error('connect ECONNREFUSED smtp.internal:25'));
      });

      it('answers 502 and keeps the SMTP error to the log', async () => {
        const error: unknown = await service.request(email).catch((caught: unknown) => caught);

        expect(error).toBeInstanceOf(HttpException);
        expect((error as HttpException).getStatus()).toBe(HttpStatus.BAD_GATEWAY);
        expect((error as HttpException).message).not.toContain('smtp.internal');
      });

      it('starts no cooldown, so the user can retry at once', async () => {
        await service.request(email).catch(() => undefined);

        await expect(service.request(email)).resolves.toBeUndefined();
        expect(send).toHaveBeenCalledTimes(2);
      });

      it('forgets the code that was never delivered', async () => {
        await service.request(email).catch(() => undefined);

        await expect(refusalOf(service.verify(email, mailedCode()))).resolves.toEqual(INVALID);
      });
    });
  });

  describe('verify', () => {
    it('accepts the mailed code once: a second use is refused', async () => {
      const code = await requestCode();

      await expect(service.verify(email, code)).resolves.toBeUndefined();
      await expect(refusalOf(service.verify(email, code))).resolves.toEqual(INVALID);
    });

    it('refuses a wrong code and still accepts the right one after it', async () => {
      const code = await requestCode();

      await expect(refusalOf(service.verify(email, wrongCodeFor(code)))).resolves.toEqual(INVALID);
      await expect(service.verify(email, code)).resolves.toBeUndefined();
    });

    it('accepts the right code on the last try OTP_MAX_ATTEMPTS allows', async () => {
      const code = await requestCode();
      for (let attempt = 1; attempt < MAX_ATTEMPTS; attempt += 1) {
        await refusalOf(service.verify(email, wrongCodeFor(code)));
      }

      await expect(service.verify(email, code)).resolves.toBeUndefined();
    });

    it('refuses even the right code after OTP_MAX_ATTEMPTS wrong tries', async () => {
      const code = await requestCode();
      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
        await expect(refusalOf(service.verify(email, wrongCodeFor(code)))).resolves.toEqual(
          INVALID,
        );
      }

      await expect(refusalOf(service.verify(email, code))).resolves.toEqual(INVALID);
    });

    it('refuses a code for an address that never asked for one', async () => {
      await expect(refusalOf(service.verify(email, '123456'))).resolves.toEqual(INVALID);
    });

    it('refuses a code that is OTP_TTL_MINUTES old', async () => {
      const code = await requestCode();
      advance(TTL_MINUTES * 60);

      await expect(refusalOf(service.verify(email, code))).resolves.toEqual(INVALID);
    });

    it('lets only one of two simultaneous uses of the code through', async () => {
      const code = await requestCode();

      const outcomes = await Promise.allSettled([
        service.verify(email, code),
        service.verify(email, code),
      ]);

      expect(outcomes.map((outcome) => outcome.status).sort()).toEqual(['fulfilled', 'rejected']);
    });

    it('counts tries that arrive together: the right code behind OTP_MAX_ATTEMPTS wrong ones is refused', async () => {
      const code = await requestCode();
      const wrong = wrongCodeFor(code);

      const outcomes = await Promise.all([
        ...Array.from({ length: MAX_ATTEMPTS }, () => refusalOf(service.verify(email, wrong))),
        refusalOf(service.verify(email, code)),
      ]);

      expect(outcomes).toEqual(Array.from({ length: MAX_ATTEMPTS + 1 }, () => INVALID));
      // The code is void for good, not only for the tries of that burst.
      await expect(refusalOf(service.verify(email, code))).resolves.toEqual(INVALID);
    });

    it('leaves nothing behind for good when a code is tried for an address that has none', async () => {
      await refusalOf(service.verify(email, '123456'));

      const key = redis.commands.find(([name]) => name === 'hincrby')?.[1] ?? '';
      const secondsLeft = await redis.ttl(key);
      expect(secondsLeft).toBeGreaterThan(0);
      expect(secondsLeft).toBeLessThanOrEqual(TTL_MINUTES * 60);
    });

    it('does not let tries made before a code was requested count against that code', async () => {
      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
        await refusalOf(service.verify(email, '123456'));
      }

      const code = await requestCode();

      await expect(service.verify(email, code)).resolves.toBeUndefined();
    });
  });

  it('keeps only a digest of the code in Redis, never the code itself', async () => {
    const code = await requestCode();
    await refusalOf(service.verify(email, wrongCodeFor(code)));
    await service.verify(email, code);

    // A digest can hold the same six digits by chance, inside its run of hex characters.
    // The code in clear would stand on its own.
    const inClear = new RegExp(`(?<![0-9a-f])${code}(?![0-9a-f])`);
    const sent = redis.commands.flat();
    expect(sent).not.toHaveLength(0);
    expect(sent.filter((argument) => inClear.test(argument))).toEqual([]);
  });
});
