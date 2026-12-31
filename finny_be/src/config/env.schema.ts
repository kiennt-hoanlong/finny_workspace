import { isIP } from 'node:net';
import { z } from 'zod';
import { parseWeeklyCron } from '../common/jobs/daily-time';
import { EMailProvider } from '../mail/mail-provider';

const splitList = (value: string): string[] =>
  value
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

/** One IP address or CIDR range. A zero-length prefix (everyone) is rejected on purpose. */
const isAddressOrRange = (entry: string): boolean => {
  const [address = '', prefix, ...rest] = entry.split('/');
  const version = isIP(address);
  if (version === 0 || address.includes('%') || rest.length > 0) {
    return false;
  }
  if (prefix === undefined) {
    return true;
  }
  const bits = Number(prefix);
  return /^\d{1,3}$/.test(prefix) && bits >= 1 && bits <= (version === 4 ? 32 : 128);
};

const envShape = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  // Which service sends the mail. SMTP serves the local mail catcher and any service that speaks
  // SMTP; each other provider has its own variables below.
  MAIL_PROVIDER: z.enum(EMailProvider).default(EMailProvider.Smtp),
  MAIL_HOST: z.string().default('localhost'),
  MAIL_PORT: z.coerce.number().int().positive().default(1025),
  MAIL_SECURE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  MAIL_USER: z.string().optional(),
  MAIL_PASS: z.string().optional(),
  MAIL_FROM: z.string().default('Finny <no-reply@finny.local>'),
  RESEND_API_KEY: z.string().optional(),
  // The Finny app on Lark, for the notices `notice-routing.ts` sends through Lark. Both or
  // neither: without them the application runs and those notices fail with a reason.
  LARK_BASE_URL: z.url().default('https://open.larksuite.com'),
  LARK_APP_ID: z.string().optional(),
  LARK_APP_SECRET: z.string().optional(),
  // Where Lark's own sign-in page is: Lark Suite here, `https://accounts.feishu.cn` for Feishu.
  LARK_ACCOUNTS_URL: z.url().default('https://accounts.larksuite.com'),
  // The links that open a page of the Finny app inside Lark (`https://applink.feishu.cn` for Feishu).
  LARK_APPLINK_URL: z.url().default('https://applink.larksuite.com'),
  // FIN-04 "Các số cài đặt sẵn" (yêu cầu chung 8). A new value applies from the next start, to
  // the sends made after it: a notice already waiting keeps the time it was given.
  LARK_TIMEOUT_SECONDS: z.coerce.number().int().positive().default(10),
  LARK_OPENER_TIMEOUT_SECONDS: z.coerce.number().int().positive().default(10),
  NOTICE_RETRY_LIMIT: z.coerce.number().int().min(0).default(3),
  NOTICE_RETRY_MINUTES: z.coerce.number().int().positive().default(5),
  NOTICE_WAITING_SEND_MINUTES: z.coerce.number().int().positive().default(10),
  NOTICE_RESEND_BATCH_SIZE: z.coerce.number().int().positive().default(50),
  NOTICE_UNKNOWN_MINUTES: z.coerce.number().int().positive().default(55),
  NOTICE_PAUSE_AFTER_FAILURES: z.coerce.number().int().positive().default(3),
  NOTICE_PAUSE_WARNING_MINUTES: z.coerce.number().int().min(0).default(15),
  NOTICE_PAUSE_PROBE_MINUTES: z.coerce.number().int().positive().default(1),
  NOTICE_WAITING_HOURS: z.coerce.number().int().positive().default(24),
  NOTICE_LOCKED_DAYS: z.coerce.number().int().positive().default(14),
  NOTICE_RETENTION_YEARS: z.coerce.number().int().positive().default(10),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_SECRET: z.string().min(32),
  // A refresh token outliving its session is harmless: the session row decides.
  JWT_REFRESH_EXPIRES_IN: z.string().default('12h'),
  SESSION_MAX_HOURS: z.coerce.number().int().positive().default(12),
  // Encrypts personal data at rest: 32 random bytes in base64 (`openssl rand -base64 32`).
  // Losing it loses the data, and changing it makes what is stored unreadable.
  PII_ENCRYPTION_KEY: z
    .string()
    // The decoder skips what is not base64, so the text itself is checked too.
    .regex(/^[A-Za-z0-9+/]{43}=$/, { error: 'must be 32 bytes encoded in base64' }),
  // Keys the hashes that find equal personal numbers (FIN-01 QT-21 f): 32 random bytes in base64,
  // not the encryption key. Changing it breaks every duplicate check until the hashes are rebuilt.
  PII_HASH_KEY: z
    .string()
    .regex(/^[A-Za-z0-9+/]{43}=$/, { error: 'must be 32 bytes encoded in base64' }),
  // When the scheduled jobs run, as cron expressions read in Viet Nam time (FIN-01 QT-43.6,
  // QT-49, QT-46.2, FIN-13 QT-55). Development may set `* * * * *` to try a job within a minute;
  // every job reads what is due from the data, so running it more often does nothing twice.
  JOB_RESIGNATION_CRON: z.string().min(1).default('0 0 * * *'),
  JOB_RETENTION_CRON: z.string().min(1).default('0 2 * * *'),
  JOB_MONTHLY_REPORT_CRON: z.string().min(1).default('30 0 1 * *'),
  JOB_LEDGER_CHECK_CRON: z.string().min(1).default('0 23 * * *'),
  // FIN-02 QT-86 c, QT-87 e: the weekly reminders of periods not locked and statements not filed
  // in time, 08:15 every Monday. Only `minute hour * * weekday`: a missed week is made up once.
  JOB_WEEKLY_REMINDER_CRON: z
    .string()
    .default('15 8 * * 1')
    .refine((value) => parseWeeklyCron(value) !== null, {
      error: 'must be "minute hour * * weekday", such as 15 8 * * 1',
    }),
  // Uploaded files are kept in the Google Cloud Storage bucket GCS_BUCKET, reached with the
  // credentials of the machine (the service account of the VM, docs/operations.md). Each call to
  // the bucket waits at most FILE_STORAGE_TIMEOUT_MS: a 20 MB upload needs more than an ordinary
  // request.
  GCS_BUCKET: z.string().trim().min(1),
  // The project of the bucket. On the VM it comes from the metadata server and may stay empty; a
  // development machine signed in with `gcloud auth application-default login` needs it.
  GCS_PROJECT_ID: z.string().default(''),
  // Only for the e2e suite: the address of a Cloud Storage emulator, reached without credentials.
  // Empty everywhere else.
  GCS_API_ENDPOINT: z.union([z.literal(''), z.url()]).default(''),
  FILE_STORAGE_TIMEOUT_MS: z.coerce.number().int().positive().default(60_000),
  CORS_ORIGINS: z.string().default(''),
  // The address users open Finny at, such as https://finny.hoanlong.vn: a notice links to the
  // page it is about, and the mail with a temporary password names the login page. Left out, they
  // carry no address.
  WEB_APP_URL: z
    .union([z.url(), z.literal('')])
    .default('')
    .transform((value) => value.replace(/\/+$/, '')),
  // Reverse proxies (the frontend server) allowed to name the client in X-Forwarded-For.
  // Addresses only: a hop count or `true` would let any caller of this port forge its address.
  TRUST_PROXY: z
    .string()
    .default('')
    .refine((value) => splitList(value).every(isAddressOrRange), {
      error: 'must be a comma-separated list of IP addresses or CIDR ranges (prefix 1 or longer)',
    })
    .transform(splitList),
  LOGIN_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
  LOGIN_LOCK_MINUTES: z.coerce.number().int().positive().default(15),
  // FIN-01 QT-05b: an email with this many wrong passwords at login within the window, over every IP
  // address, has its owner told, and from that one on every login of it answers this much later. At
  // most ten seconds: the frontend server gives up on a request after fifteen.
  LOGIN_ALERT_ATTEMPTS: z.coerce.number().int().positive().default(5),
  LOGIN_ALERT_WINDOW_MINUTES: z.coerce.number().int().positive().default(60),
  LOGIN_ALERT_DELAY_MS: z.coerce.number().int().positive().max(10_000).default(5000),
  // A notice that could not be sent is tried again after this long (FIN-04 QT-28.1: 5 minutes).
  NOTIFICATION_RETRY_SECONDS: z.coerce.number().int().positive().default(300),
  // The daily jobs (the duplicate scan at 01:00, the code change reminder at 08:00) and the check
  // of the books a start-up makes up when 23:00 was missed. Off in the e2e suite, which runs them
  // itself: a scan of its own would change what a test sees.
  SCHEDULED_JOBS_ENABLED: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
  THROTTLE_TTL_MS: z.coerce.number().int().positive().default(60_000),
  THROTTLE_LIMIT: z.coerce.number().int().positive().default(100),
  AUTH_THROTTLE_LIMIT: z.coerce.number().int().positive().default(10),
  // `GET /auth/session`, which the pages ask on every navigation: twenty a minute for each of
  // thirty people at one address.
  SESSION_CHECK_THROTTLE_LIMIT: z.coerce.number().int().positive().default(600),
});

// Access and refresh tokens carry the same claims: the secret is all that tells them apart.
const hasDistinctJwtSecrets = (env: z.infer<typeof envShape>): boolean =>
  env.JWT_ACCESS_SECRET !== env.JWT_REFRESH_SECRET;

const hasMailProviderKey = (env: z.infer<typeof envShape>): boolean =>
  env.MAIL_PROVIDER !== EMailProvider.Resend || Boolean(env.RESEND_API_KEY);

/**
 * What the check of the Lark connection needs (`lark-check.ts`), with the same defaults: it runs
 * also when the other settings are missing or wrong.
 */
export const larkEnvSchema = envShape.pick({
  LARK_BASE_URL: true,
  LARK_APP_ID: true,
  LARK_APP_SECRET: true,
  LARK_ACCOUNTS_URL: true,
  LARK_TIMEOUT_SECONDS: true,
});

const hasWholeLarkApp = (env: z.infer<typeof envShape>): boolean =>
  Boolean(env.LARK_APP_ID) === Boolean(env.LARK_APP_SECRET);

export const envSchema = envShape
  .refine(hasDistinctJwtSecrets, {
    path: ['JWT_REFRESH_SECRET'],
    error: 'must differ from JWT_ACCESS_SECRET',
  })
  .refine(hasMailProviderKey, {
    path: ['RESEND_API_KEY'],
    error: 'required when MAIL_PROVIDER is resend',
  })
  .refine(hasWholeLarkApp, {
    path: ['LARK_APP_SECRET'],
    error: 'LARK_APP_ID and LARK_APP_SECRET go together',
  });

export type TEnv = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): TEnv {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment variables: ${details}`);
  }
  return result.data;
}
