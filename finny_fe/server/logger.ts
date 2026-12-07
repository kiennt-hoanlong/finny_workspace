import pino from 'pino';

import { env } from './env';

export const logger = pino({
  level: env.LOG_LEVEL,
  redact: ['*.password', '*.token', '*.secret', 'headers.authorization', 'headers.cookie'],
});
