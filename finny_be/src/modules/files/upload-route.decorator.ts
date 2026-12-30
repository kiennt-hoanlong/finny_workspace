import { UPLOAD_FILE_MAX_BYTES } from '@finny/shared';
import { applyDecorators, HttpStatus, Post, Type, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { UploadedFileResponseDto } from '../../storage/uploaded-file-response.dto';
import { UploadTooLargeInterceptor } from './upload-too-large.interceptor';

/** Each upload is held in memory up to 20 MB: fewer per minute than the global limit. */
const UPLOAD_THROTTLE = { default: { limit: 20, ttl: 60_000 } };

/**
 * `POST <module>/attachments/upload` (FIN-13 model): one file as multipart/form-data in the field `file`, 20 MB at most
 * (FIN-01 mục 6 dòng 4), no other field. The handler takes `@UploadedFile()`. `answer`: for a module
 * that says more of the file.
 */
export const UploadRoute = (answer: Type = UploadedFileResponseDto) =>
  applyDecorators(
    ApiConsumes('multipart/form-data'),
    ApiBody({
      schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } },
    }),
    ApiEnvelope(answer, { status: HttpStatus.CREATED }),
    ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.PAYLOAD_TOO_LARGE, HttpStatus.SERVICE_UNAVAILABLE),
    UseInterceptors(
      UploadTooLargeInterceptor,
      FileInterceptor('file', {
        limits: { fileSize: UPLOAD_FILE_MAX_BYTES, files: 1, fields: 0, parts: 1 },
      }),
    ),
    Throttle(UPLOAD_THROTTLE),
    Post('attachments/upload'),
  );
