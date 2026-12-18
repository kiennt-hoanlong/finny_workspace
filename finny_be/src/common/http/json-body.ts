import { IncomingMessage } from 'node:http';
import { PARTNER_IMPORT_MAX_BODY_BYTES } from '@finny/shared';
import { NestExpressApplication } from '@nestjs/platform-express';

/** `POST /partner-imports` under the global prefix and the default version (`app.setup.ts`). */
const PARTNER_IMPORT_PATH = '/api/v1/partner-imports';
const FISCAL_YEAR_FILE_PATH = '/api/v1/fiscal-years/files';

/**
 * A file of a fiscal year travels as base64 in a JSON body (FIN-02 UC 4.3): 20 MB make 26.7 MB of
 * text. The room left over lets a file a little too large reach the route, which names the refusal.
 */
export const FISCAL_YEAR_UPLOAD_MAX_BODY_BYTES = 28 * 1024 * 1024;

const JSON_MEDIA_TYPE = /^application\/(?:[\w.-]+\+)?json\b/i;

type TRequestLine = Pick<IncomingMessage, 'method' | 'url'>;

const isPostTo = ({ method, url }: TRequestLine, path: string): boolean =>
  method === 'POST' && (url ?? '').split('?')[0] === path;

/** Whether the request sends the rows of an import of partners: a large body (P0-T12). */
export const isPartnerImportUpload = (request: TRequestLine): boolean =>
  isPostTo(request, PARTNER_IMPORT_PATH);

/** Whether the request uploads a file of a fiscal year: the other large body. */
export const isFiscalYearFileUpload = (request: TRequestLine): boolean =>
  isPostTo(request, FISCAL_YEAR_FILE_PATH);

const LARGE_BODIES = [
  { isUpload: isPartnerImportUpload, limit: PARTNER_IMPORT_MAX_BODY_BYTES },
  { isUpload: isFiscalYearFileUpload, limit: FISCAL_YEAR_UPLOAD_MAX_BODY_BYTES },
] as const;

/**
 * JSON bodies take the default 100 KB, the two uploads above their own limit. Their parsers go
 * first and the last one leaves a body already read. All carry the name of Nest's own JSON
 * parser, so Nest does not add another.
 */
export const useJsonBodies = (app: NestExpressApplication): void => {
  LARGE_BODIES.forEach(({ isUpload, limit }) => {
    app.useBodyParser('json', {
      limit,
      type: (request: IncomingMessage) =>
        isUpload(request) && JSON_MEDIA_TYPE.test(request.headers['content-type'] ?? ''),
    });
  });
  app.useBodyParser('json');
};
