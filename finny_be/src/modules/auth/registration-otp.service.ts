import { createHash, timingSafeEqual, randomInt } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import Redis from 'ioredis';
import { MailService } from '../../mail/mail.service';
import { REDIS_CLIENT } from '../../redis/redis.constants';
import { UsersService } from '../users/users.service';

const OTP_TTL_SECONDS = 10 * 60;
const RESEND_COOLDOWN_SECONDS = 60;
const MAX_VERIFY_ATTEMPTS = 5;
const INVALID_OTP_MESSAGE = 'Invalid or expired verification code';

@Injectable()
export class RegistrationOtpService {
  private readonly logger = new Logger(RegistrationOtpService.name);

  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly usersService: UsersService,
    private readonly mailService: MailService,
  ) {}

  /** Sends a one-time code to an email that has no account yet. */
  async request(rawEmail: string): Promise<void> {
    const email = this.normalize(rawEmail);
    if (await this.usersService.findByEmail(email)) {
      throw new ConflictException('Email already registered');
    }

    const cooldownKey = `otp:cooldown:${this.hash(email)}`;
    const allowed = await this.redis.set(cooldownKey, '1', 'EX', RESEND_COOLDOWN_SECONDS, 'NX');
    if (!allowed) {
      const wait = Math.max(1, await this.redis.ttl(cooldownKey));
      throw new HttpException(
        `Please wait ${wait} seconds before requesting a new code`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const key = this.otpKey(email);
    await this.redis
      .multi()
      .hset(key, { codeHash: this.hashCode(email, code), attempts: 0 })
      .expire(key, OTP_TTL_SECONDS)
      .exec();

    try {
      await this.mailService.send({
        to: email,
        subject: 'Your verification code',
        text: `Your verification code is ${code}. It expires in ${OTP_TTL_SECONDS / 60} minutes. If you did not request it, ignore this email.`,
        html: `<p>Your verification code is <strong>${code}</strong>.</p><p>It expires in ${OTP_TTL_SECONDS / 60} minutes. If you did not request it, ignore this email.</p>`,
      });
    } catch (error) {
      await this.redis.del(key, cooldownKey);
      this.logger.error(`Failed to send OTP email: ${String(error)}`);
      throw new HttpException('Could not send verification email', HttpStatus.BAD_GATEWAY);
    }
  }

  /** Consumes the code. Single-use; invalidated after too many wrong attempts. */
  async verify(rawEmail: string, code: string): Promise<void> {
    const email = this.normalize(rawEmail);
    const key = this.otpKey(email);
    const stored = await this.redis.hget(key, 'codeHash');
    if (!stored) {
      throw new BadRequestException(INVALID_OTP_MESSAGE);
    }

    const attempts = await this.redis.hincrby(key, 'attempts', 1);
    if (attempts > MAX_VERIFY_ATTEMPTS) {
      await this.redis.del(key);
      throw new BadRequestException(INVALID_OTP_MESSAGE);
    }

    const expected = Buffer.from(stored);
    const actual = Buffer.from(this.hashCode(email, code));
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
      throw new BadRequestException(INVALID_OTP_MESSAGE);
    }
    await this.redis.del(key);
  }

  private normalize(email: string): string {
    return email.trim().toLowerCase();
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
