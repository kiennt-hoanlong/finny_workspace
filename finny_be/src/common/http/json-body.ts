import { IncomingMessage } from 'node:http';
import {
  ENTRY_IMPORT_MAX_BODY_BYTES,
  JOURNAL_ENTRY_MAX_BODY_BYTES,
  MISA_CLOSING_MAX_BODY_BYTES,
  PARTNER_IMPORT_MAX_BODY_BYTES,
  SAMPLE_ENTRY_MAX_BODY_BYTES,
} from '@finny/shared';
import { NestExpressApplication } from '@nestjs/platform-express';

/** `POST /partner-imports` under the global prefix and the default version (`app.setup.ts`). */
const PARTNER_IMPORT_PATH = '/api/v1/partner-imports';
/** The writes of `/journal-entries`: a draft, its check and an amendment all carry the lines. */
const JOURNAL_ENTRIES_PATH = '/api/v1/journal-entries';
/** "Thêm" and "Sửa" of a sample entry, both with its lines. */
const SAMPLE_ENTRIES_PATH = '/api/v1/sample-entries';
/** "Chốt version MISA": every entry of a period. */
const MISA_CLOSINGS_PATH = '/api/v1/misa-closings';
/** The check of a catch-up file, and what is made of it: the accounts chosen for its rows. */
const ENTRY_IMPORTS_PATH = '/api/v1/entry-imports';

const JSON_MEDIA_TYPE = /^application\/(?:[\w.-]+\+)?json\b/i;

type TRequestLine = Pick<IncomingMessage, 'method' | 'url'>;

const pathOf = ({ url }: TRequestLine): string => (url ?? '').split('?')[0] ?? '';

/** Whether the request is for the collection at `base` or for something under it. */
const isAtOrUnder = (request: TRequestLine, base: string): boolean => {
  const path = pathOf(request);
  return path === base || path.startsWith(`${base}/`);
};

/** Whether the request sends the rows of an import of partners: a large body (P0-T12). */
export const isPartnerImportUpload = (request: TRequestLine): boolean =>
  request.method === 'POST' && pathOf(request) === PARTNER_IMPORT_PATH;

/** Whether the request may carry the lines of an entry, up to `JOURNAL_LINES_MAX` of them. */
export const isJournalEntryWrite = (request: TRequestLine): boolean =>
  isAtOrUnder(request, JOURNAL_ENTRIES_PATH);

/** Whether the request may carry the lines of a sample entry, up to `SAMPLE_ENTRY_MAX_LINES`. */
export const isSampleEntryWrite = (request: TRequestLine): boolean =>
  isAtOrUnder(request, SAMPLE_ENTRIES_PATH);

/** Whether the request may carry the entries of a period, up to `MISA_CLOSING_ENTRIES_MAX`. */
export const isMisaClosing = (request: TRequestLine): boolean =>
  isAtOrUnder(request, MISA_CLOSINGS_PATH);

/** Whether the request may carry the choices of a check, up to `ENTRY_IMPORT_ROW_CHOICES_MAX`. */
export const isEntryImportWrite = (request: TRequestLine): boolean =>
  isAtOrUnder(request, ENTRY_IMPORTS_PATH);

const LARGE_BODIES = [
  { isLarge: isPartnerImportUpload, limit: PARTNER_IMPORT_MAX_BODY_BYTES },
  { isLarge: isJournalEntryWrite, limit: JOURNAL_ENTRY_MAX_BODY_BYTES },
  { isLarge: isSampleEntryWrite, limit: SAMPLE_ENTRY_MAX_BODY_BYTES },
  { isLarge: isMisaClosing, limit: MISA_CLOSING_MAX_BODY_BYTES },
  { isLarge: isEntryImportWrite, limit: ENTRY_IMPORT_MAX_BODY_BYTES },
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
