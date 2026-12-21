import { validateEnv } from './env.schema';

const valid = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  REDIS_URL: 'redis://localhost:6379/0',
  JWT_ACCESS_SECRET: 'a'.repeat(32),
  PII_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString('base64'),
  PII_HASH_KEY: Buffer.alloc(32, 2).toString('base64'),
  JWT_REFRESH_SECRET: 'b'.repeat(32),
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
    it('keeps files on the disk unless told otherwise', () => {
      expect(validateEnv(valid).FILE_STORAGE_DRIVER).toBe('local');
    });

    it('needs a bucket to keep them on Google Cloud Storage', () => {
      expect(() => validateEnv({ ...valid, FILE_STORAGE_DRIVER: 'gcs' })).toThrow(
        /GCS_BUCKET: required when FILE_STORAGE_DRIVER is gcs/,
      );
      expect(
        validateEnv({ ...valid, FILE_STORAGE_DRIVER: 'gcs', GCS_BUCKET: 'finny-storage' })
          .GCS_BUCKET,
      ).toBe('finny-storage');
    });

    it('refuses a driver it does not know', () => {
      expect(() => validateEnv({ ...valid, FILE_STORAGE_DRIVER: 's3' })).toThrow(
        /FILE_STORAGE_DRIVER/,
      );
    });
  });
});
