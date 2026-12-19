import { IncomingMessage } from 'node:http';
import { PARTNER_IMPORT_MAX_BODY_BYTES } from '@finny/shared';
import { NestExpressApplication } from '@nestjs/platform-express';

/** `POST /partner-imports` under the global prefix and the default version (`app.setup.ts`). */
const PARTNER_IMPORT_PATH = '/api/v1/partner-imports';

const JSON_MEDIA_TYPE = /^application\/(?:[\w.-]+\+)?json\b/i;

type TRequestLine = Pick<IncomingMessage, 'method' | 'url'>;

const isPostTo = ({ method, url }: TRequestLine, path: string): boolean =>
  method === 'POST' && (url ?? '').split('?')[0] === path;

/** Whether the request sends the rows of an import of partners: a large body (P0-T12). */
export const isPartnerImportUpload = (request: TRequestLine): boolean =>
  isPostTo(request, PARTNER_IMPORT_PATH);

const LARGE_BODIES = [
  { isUpload: isPartnerImportUpload, limit: PARTNER_IMPORT_MAX_BODY_BYTES },
] as const;

/**
 * JSON bodies take the default 100 KB, the import above its own limit; files go as multipart to the upload route of their module (`POST <module>/attachments/upload`). Their parsers go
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
