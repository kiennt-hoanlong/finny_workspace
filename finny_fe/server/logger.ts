import { CONFIRM_PASSWORD_HEADER } from '@finny/shared';
import pino from 'pino';

import { env } from './env';

export const LOG_REDACT_PATHS = [
  '*.password',
  '*.token',
  '*.secret',
  'headers.authorization',
  'headers.cookie',
  `headers["${CONFIRM_PASSWORD_HEADER}"]`,
];

export const logger = pino({ level: env.LOG_LEVEL, redact: LOG_REDACT_PATHS });
