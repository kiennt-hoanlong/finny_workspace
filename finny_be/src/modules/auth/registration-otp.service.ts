import { createHash, timingSafeEqual, randomInt } from 'node:crypto';
import { EApiErrorCode } from '@finny/shared';
import { HttpException, HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { AppException } from '../../common/exceptions/app.exception';
import { TEnv } from '../../config/env.schema';
import { MailService } from '../../mail/mail.service';
import { REDIS_CLIENT } from '../../redis/redis.constants';
import { UserCredentialsService } from '../users/user-credentials.service';

/** One answer for a wrong, expired, used-up and never-requested code: it tells an attacker nothing. */
const invalidOtp = (): AppException =>
  new AppException(
    HttpStatus.BAD_REQUEST,
    EApiErrorCode.OtpInvalid,
    'Invalid or expired verification code',
  );

@Injectable()
export class RegistrationOtpService {
  private readonly logger = new Logger(RegistrationOtpService.name);

  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly credentials: UserCredentialsService,
    private readonly mailService: MailService,
    private readonly config: ConfigService<TEnv, true>,
  ) {}

  /** Sends a one-time code to an email that has no account yet. */
  async request(email: string): Promise<void> {
    if (await this.credentials.emailExists(email)) {
      throw new AppException(
        HttpStatus.CONFLICT,
        EApiErrorCode.EmailTaken,
        'Email already registered',
      );
    }

    const cooldownSeconds = this.config.get('OTP_RESEND_COOLDOWN_SECONDS', { infer: true });
    const cooldownKey = `otp:cooldown:${this.hash(email)}`;
    const allowed = await this.redis.set(cooldownKey, '1', 'EX', cooldownSeconds, 'NX');
    if (!allowed) {
      const wait = Math.max(1, await this.redis.ttl(cooldownKey));
      throw new AppException(
        HttpStatus.TOO_MANY_REQUESTS,
        EApiErrorCode.OtpCooldown,
        `Please wait ${wait} seconds before requesting a new code`,
        wait,
      );
    }

    const ttlMinutes = this.config.get('OTP_TTL_MINUTES', { infer: true });
    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const key = this.otpKey(email);
    await this.redis
      .multi()
      .hset(key, { codeHash: this.hashCode(email, code), attempts: 0 })
      .expire(key, this.codeTtlSeconds())
      .exec();

    try {
      await this.mailService.send({
        to: email,
        subject: 'Your verification code',
        text: `Your verification code is ${code}. It expires in ${ttlMinutes} minutes. If you did not request it, ignore this email.`,
        html: `<p>Your verification code is <strong>${code}</strong>.</p><p>It expires in ${ttlMinutes} minutes. If you did not request it, ignore this email.</p>`,
      });
    } catch (error) {
      await this.redis.del(key, cooldownKey);
      this.logger.error(`Failed to send OTP email: ${String(error)}`);
      throw new HttpException('Could not send verification email', HttpStatus.BAD_GATEWAY);
    }
  }

  /** Consumes the code. Single-use; invalidated after too many wrong attempts. */
  async verify(email: string, code: string): Promise<void> {
    const key = this.otpKey(email);
    // One transaction: no other request runs between counting this try and reading the code, so
    // tries that arrive together cannot outrun OTP_MAX_ATTEMPTS. Without a code HINCRBY creates
    // the key; EXPIRE NX gives that stray counter an end and leaves the expiry of a code alone.
    const replies = await this.redis
      .multi()
      .hincrby(key, 'attempts', 1)
      .hget(key, 'codeHash')
      .expire(key, this.codeTtlSeconds(), 'NX')
      .exec();
    const failure = replies?.find(([error]) => error !== null)?.[0];
    if (!replies || failure) {
      throw failure ?? new Error('Redis discarded the code verification');
    }
    const attempts = Number(replies[0]?.[1]);
    const stored = replies[1]?.[1];

    if (typeof stored !== 'string') {
      throw invalidOtp();
    }
    if (attempts > this.config.get('OTP_MAX_ATTEMPTS', { infer: true })) {
      await this.redis.del(key);
      throw invalidOtp();
    }

    const expected = Buffer.from(stored);
    const actual = Buffer.from(this.hashCode(email, code));
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
      throw invalidOtp();
    }
    // DEL answers 1 to one caller only: of two requests with the right code, one consumes it.
    if ((await this.redis.del(key)) !== 1) {
      throw invalidOtp();
    }
  }

  private codeTtlSeconds(): number {
    return this.config.get('OTP_TTL_MINUTES', { infer: true }) * 60;
  }

  private otpKey(email: string): string {
    return `otp:register:${this.hash(email)}`;
  }

  private hashCode(email: string, code: string): string {
    return this.hash(`${email}:${code}`);
  }

  private hash(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }
}
