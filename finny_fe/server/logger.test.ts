// @vitest-environment node
import { CONFIRM_PASSWORD_HEADER } from '@finny/shared';
import pino from 'pino';

import { LOG_REDACT_PATHS } from './logger';

describe('the log', () => {
  it('never holds the confirmation password, the Bearer token or the cookies of a request', () => {
    const lines: string[] = [];
    const log = pino({ redact: LOG_REDACT_PATHS }, { write: (line: string) => lines.push(line) });
    log.info({
      headers: {
        [CONFIRM_PASSWORD_HEADER]: 'password123',
        authorization: 'Bearer a-1',
        cookie: 'access_token=a-1',
      },
    });
    expect(lines.join('')).not.toMatch(/password123|a-1/);
  });
});
