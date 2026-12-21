import { IncomingMessage } from 'node:http';
import { JOURNAL_ENTRY_MAX_BODY_BYTES, PARTNER_IMPORT_MAX_BODY_BYTES } from '@finny/shared';
import { NestExpressApplication } from '@nestjs/platform-express';

/** `POST /partner-imports` under the global prefix and the default version (`app.setup.ts`). */
const PARTNER_IMPORT_PATH = '/api/v1/partner-imports';
/** The writes of `/journal-entries`: a draft, its check and an amendment all carry the lines. */
const JOURNAL_ENTRIES_PATH = '/api/v1/journal-entries';

const JSON_MEDIA_TYPE = /^application\/(?:[\w.-]+\+)?json\b/i;

type TRequestLine = Pick<IncomingMessage, 'method' | 'url'>;

const pathOf = ({ url }: TRequestLine): string => (url ?? '').split('?')[0] ?? '';

/** Whether the request sends the rows of an import of partners: a large body (P0-T12). */
export const isPartnerImportUpload = (request: TRequestLine): boolean =>
  request.method === 'POST' && pathOf(request) === PARTNER_IMPORT_PATH;

/** Whether the request may carry the lines of an entry, up to `JOURNAL_LINES_MAX` of them. */
export const isJournalEntryWrite = (request: TRequestLine): boolean => {
  const path = pathOf(request);
  return path === JOURNAL_ENTRIES_PATH || path.startsWith(`${JOURNAL_ENTRIES_PATH}/`);
};

const LARGE_BODIES = [
  { isLarge: isPartnerImportUpload, limit: PARTNER_IMPORT_MAX_BODY_BYTES },
  { isLarge: isJournalEntryWrite, limit: JOURNAL_ENTRY_MAX_BODY_BYTES },
] as const;

/**
 * JSON bodies take the default 100 KB, those above their own limit; files go as multipart to the
 * upload route of their module (`POST <module>/attachments/upload`). The parsers of the large ones
 * go first and the last one leaves a body already read. All carry the name of Nest's own JSON
 * parser, so Nest does not add another.
 */
export const useJsonBodies = (app: NestExpressApplication): void => {
  LARGE_BODIES.forEach(({ isLarge, limit }) => {
    app.useBodyParser('json', {
      limit,
      type: (request: IncomingMessage) =>
        isLarge(request) && JSON_MEDIA_TYPE.test(request.headers['content-type'] ?? ''),
    });
  });
  app.useBodyParser('json');
};
