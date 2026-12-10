import { IncomingMessage } from 'node:http';
import { PARTNER_IMPORT_MAX_BODY_BYTES } from '@finny/shared';
import { NestExpressApplication } from '@nestjs/platform-express';

/** `POST /partner-imports` under the global prefix and the default version (`app.setup.ts`). */
const PARTNER_IMPORT_PATH = '/api/v1/partner-imports';

const JSON_MEDIA_TYPE = /^application\/(?:[\w.-]+\+)?json\b/i;

/** Whether the request sends the rows of an import of partners: the one large body (P0-T12). */
export const isPartnerImportUpload = ({
  method,
  url,
}: Pick<IncomingMessage, 'method' | 'url'>): boolean =>
  method === 'POST' && (url ?? '').split('?')[0] === PARTNER_IMPORT_PATH;

/**
 * JSON bodies take the default 100 KB, an import of partners `PARTNER_IMPORT_MAX_BODY_BYTES`. The
 * import's parser goes first and the other leaves a body already read. Both carry the name of
 * Nest's own JSON parser, so Nest does not add a third.
 */
export const useJsonBodies = (app: NestExpressApplication): void => {
  app.useBodyParser('json', {
    limit: PARTNER_IMPORT_MAX_BODY_BYTES,
    type: (request: IncomingMessage) =>
      isPartnerImportUpload(request) && JSON_MEDIA_TYPE.test(request.headers['content-type'] ?? ''),
  });
  app.useBodyParser('json');
};
