import { validateEnv } from './env.schema';

const valid = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  REDIS_URL: 'redis://localhost:6379/0',
  JWT_ACCESS_SECRET: 'a'.repeat(32),
  PII_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString('base64'),
  PII_HASH_KEY: Buffer.alloc(32, 2).toString('base64'),
  JWT_REFRESH_SECRET: 'b'.repeat(32),
  GCS_BUCKET: 'finny-storage',
};

describe('validateEnv', () => {
  it('applies defaults and coerces numbers', () => {
    const env = validateEnv({ ...valid, PORT: '4000' });
    expect(env.PORT).toBe(4000);
    expect(env.NODE_ENV).toBe('development');
  });

  it('throws on missing or weak secrets', () => {
    expect(() => validateEnv({ ...valid, JWT_ACCESS_SECRET: 'short' })).toThrow(
      /JWT_ACCESS_SECRET/,
    );
    expect(() => validateEnv({})).toThrow(/DATABASE_URL/);
    expect(() => validateEnv({ ...valid, PII_ENCRYPTION_KEY: 'c2hvcnQ=' })).toThrow(
      /PII_ENCRYPTION_KEY: must be 32 bytes encoded in base64/,
    );
    // 32 bytes once decoded, but only because the decoder skips what is not base64.
    expect(() =>
      validateEnv({ ...valid, PII_ENCRYPTION_KEY: `!!${valid.PII_ENCRYPTION_KEY}` }),
    ).toThrow(/PII_ENCRYPTION_KEY/);
    expect(() => validateEnv({ ...valid, PII_ENCRYPTION_KEY: undefined })).toThrow(
      /PII_ENCRYPTION_KEY/,
    );
    expect(() => validateEnv({ ...valid, PII_HASH_KEY: undefined })).toThrow(/PII_HASH_KEY/);
    expect(() => validateEnv({ ...valid, PII_HASH_KEY: 'c2hvcnQ=' })).toThrow(
      /PII_HASH_KEY: must be 32 bytes encoded in base64/,
    );
  });

  it('refuses one secret for both tokens: a refresh token would pass as an access token', () => {
    expect(() => validateEnv({ ...valid, JWT_REFRESH_SECRET: valid.JWT_ACCESS_SECRET })).toThrow(
      /JWT_REFRESH_SECRET: must differ from JWT_ACCESS_SECRET/,
    );
  });

  it('trusts no proxy by default and reads TRUST_PROXY as a list of addresses and ranges', () => {
    expect(validateEnv(valid).TRUST_PROXY).toEqual([]);
    expect(validateEnv({ ...valid, TRUST_PROXY: '' }).TRUST_PROXY).toEqual([]);
    expect(
      validateEnv({ ...valid, TRUST_PROXY: '172.16.0.0/12, 10.1.2.3,fd00::/8' }).TRUST_PROXY,
    ).toEqual(['172.16.0.0/12', '10.1.2.3', 'fd00::/8']);
  });

  it.each([
    'true',
    '1',
    'loopback',
    '0.0.0.0/0',
    '::/0',
    '10.0.0.0/33',
    '10.0.0.0/8/8',
    'fe.local',
  ])('rejects TRUST_PROXY=%s (it would trust every caller or is not an address)', (value) => {
    expect(() => validateEnv({ ...valid, TRUST_PROXY: value })).toThrow(/TRUST_PROXY/);
  });

  describe('mail provider', () => {
    it('sends through SMTP when no provider is named', () => {
      expect(validateEnv(valid).MAIL_PROVIDER).toBe('smtp');
    });

    it('accepts Resend with its API key', () => {
      const env = validateEnv({ ...valid, MAIL_PROVIDER: 'resend', RESEND_API_KEY: 're_test' });
      expect(env.MAIL_PROVIDER).toBe('resend');
      expect(env.RESEND_API_KEY).toBe('re_test');
    });

    it.each([undefined, ''])('refuses Resend without its API key (%p)', (key) => {
      expect(() => validateEnv({ ...valid, MAIL_PROVIDER: 'resend', RESEND_API_KEY: key })).toThrow(
        /RESEND_API_KEY: required when MAIL_PROVIDER is resend/,
      );
    });

    it('refuses a provider it does not know', () => {
      expect(() => validateEnv({ ...valid, MAIL_PROVIDER: 'sendgrid' })).toThrow(/MAIL_PROVIDER/);
    });
  });

  describe('file storage', () => {
    it('does not start without a bucket to keep files in', () => {
      expect(() => validateEnv({ ...valid, GCS_BUCKET: undefined })).toThrow(/GCS_BUCKET/);
      expect(() => validateEnv({ ...valid, GCS_BUCKET: '  ' })).toThrow(/GCS_BUCKET/);
      expect(validateEnv(valid).GCS_BUCKET).toBe('finny-storage');
    });

    it('reaches Cloud Storage itself unless an emulator address is given', () => {
      expect(validateEnv(valid).GCS_API_ENDPOINT).toBe('');
      expect(() => validateEnv({ ...valid, GCS_API_ENDPOINT: 'localhost' })).toThrow(
        /GCS_API_ENDPOINT/,
      );
    });
  });

  describe('the weekly reminders (FIN-02 QT-86 c)', () => {
    it('run at 08:15 every Monday unless told otherwise', () => {
      expect(validateEnv(valid).JOB_WEEKLY_REMINDER_CRON).toBe('15 8 * * 1');
    });

    it('take only "minute hour * * weekday"', () => {
      expect(() => validateEnv({ ...valid, JOB_WEEKLY_REMINDER_CRON: '* * * * *' })).toThrow(
        /JOB_WEEKLY_REMINDER_CRON/,
      );
    });
  });

  describe('an email with many wrong passwords in an hour (FIN-01 QT-05b)', () => {
    it('counts five in sixty minutes and waits five seconds unless told otherwise', () => {
      expect(validateEnv(valid)).toMatchObject({
        LOGIN_ALERT_ATTEMPTS: 5,
        LOGIN_ALERT_WINDOW_MINUTES: 60,
        LOGIN_ALERT_DELAY_MS: 5000,
      });
    });

    it('never waits so long that the frontend server gives up on the login', () => {
      expect(validateEnv({ ...valid, LOGIN_ALERT_DELAY_MS: '10000' }).LOGIN_ALERT_DELAY_MS).toBe(
        10_000,
      );
      expect(() => validateEnv({ ...valid, LOGIN_ALERT_DELAY_MS: '10001' })).toThrow(
        /LOGIN_ALERT_DELAY_MS/,
      );
    });

    // A blank line in a .env file reads as 0, which would switch the wait off without a word.
    it.each(['', '0', '-1'])('does not start with a wait of "%s"', (value) => {
      expect(() => validateEnv({ ...valid, LOGIN_ALERT_DELAY_MS: value })).toThrow(
        /LOGIN_ALERT_DELAY_MS/,
      );
    });
  });
});
