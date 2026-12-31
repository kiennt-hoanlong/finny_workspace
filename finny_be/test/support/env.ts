/**
 * The settings the e2e suite runs with: the stack of docker-compose.test.yml at the repository
 * root. They replace whatever the shell holds, so a DATABASE_URL or REDIS_URL exported for
 * development can never send the suite to a database or a Redis that holds real data. To run
 * against another test stack, set E2E_DATABASE_URL / E2E_REDIS_URL / E2E_GCS_API_ENDPOINT.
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
  JWT_REFRESH_EXPIRES_IN: '12h',
  SESSION_MAX_HOURS: '12',
  // 32 bytes in base64. A fixed test key: nothing real is ever encrypted with it.
  PII_ENCRYPTION_KEY: 'ZTJlLXBpaS1rZXktMDEyMzQ1Njc4OS1hYmNkZWZnaGk=',
  PII_HASH_KEY: 'ZTJlLXBpaS1oYXNoLWtleS0wMTIzNDU2Nzg5LWFiY2Q=',
  CORS_ORIGINS: '',
  // Where the notices of the suite link to.
  WEB_APP_URL: 'https://finny.test',
  // The suite is the only caller, so it may name the client address (`ip` of a request).
  TRUST_PROXY: '127.0.0.1',
  LOGIN_MAX_ATTEMPTS: '5',
  LOGIN_LOCK_MINUTES: '15',
  LOGIN_ALERT_ATTEMPTS: '5',
  LOGIN_ALERT_WINDOW_MINUTES: '60',
  // Long enough to be told from an answer that did not wait, short enough for the suite.
  LOGIN_ALERT_DELAY_MS: '200',
  // A failed notice is sent again after this long; the suite cannot wait five minutes.
  NOTIFICATION_RETRY_SECONDS: '1',
  // Lark is replaced by `FakeLark`; whatever a developer's .env holds, the suite has no key.
  LARK_APP_ID: '',
  LARK_APP_SECRET: '',
  // A test runs a daily job itself; one starting on its own would change what the test sees.
  SCHEDULED_JOBS_ENABLED: 'false',
  // Every request of the suite comes from 127.0.0.1: the rate limits must not be what a test meets.
  THROTTLE_TTL_MS: '60000',
  THROTTLE_LIMIT: '1000000',
  AUTH_THROTTLE_LIMIT: '1000000',
  SESSION_CHECK_THROTTLE_LIMIT: '1000000',
  // Files go to the Cloud Storage emulator of docker-compose.test.yml, whatever the .env says: the
  // suite never writes to a real bucket. The bucket is made by global-setup.ts.
  GCS_BUCKET: 'finny-e2e',
  GCS_PROJECT_ID: 'finny-e2e',
  GCS_API_ENDPOINT: process.env.E2E_GCS_API_ENDPOINT ?? 'http://localhost:54443',
};

Object.assign(process.env, SETTINGS);
