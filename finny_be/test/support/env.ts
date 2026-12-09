/**
 * The settings the e2e suite runs with: the stack of docker-compose.test.yml at the repository
 * root. They replace whatever the shell holds, so a DATABASE_URL or REDIS_URL exported for
 * development can never send the suite to a database or a Redis that holds real data. To run
 * against another test stack, set E2E_DATABASE_URL / E2E_REDIS_URL.
 */
const SETTINGS: Readonly<Record<string, string>> = {
  NODE_ENV: 'test',
  LOG_LEVEL: 'silent',
  DATABASE_URL:
    process.env.E2E_DATABASE_URL ??
    'postgresql://finny:finny@localhost:55432/finny_test?schema=public',
  REDIS_URL: process.env.E2E_REDIS_URL ?? 'redis://localhost:56379/0',
  JWT_ACCESS_SECRET: 'e2e-access-secret-0123456789-abcdefghij',
  JWT_ACCESS_EXPIRES_IN: '15m',
  JWT_REFRESH_SECRET: 'e2e-refresh-secret-0123456789-abcdefghij',
  JWT_REFRESH_EXPIRES_IN: '7d',
  // 32 bytes in base64. A fixed test key: nothing real is ever encrypted with it.
  PII_ENCRYPTION_KEY: 'ZTJlLXBpaS1rZXktMDEyMzQ1Njc4OS1hYmNkZWZnaGk=',
  CORS_ORIGINS: '',
  TRUST_PROXY: '',
  LOGIN_MAX_ATTEMPTS: '3',
  LOGIN_LOCK_MINUTES: '15',
  OTP_TTL_MINUTES: '10',
  OTP_RESEND_COOLDOWN_SECONDS: '60',
  OTP_MAX_ATTEMPTS: '5',
  // Every request of the suite comes from 127.0.0.1: the rate limits must not be what a test meets.
  THROTTLE_TTL_MS: '60000',
  THROTTLE_LIMIT: '1000000',
  AUTH_THROTTLE_LIMIT: '1000000',
};

Object.assign(process.env, SETTINGS);
