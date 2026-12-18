import { IStoredFileRef, UPLOAD_FILE_MAX_BYTES } from '@finny/shared';
import {
  BadRequestException,
  Controller,
  HttpStatus,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { StoredFileResponseDto } from '../../storage/stored-file-response.dto';
import { IUploadedFile, UploadedFilesService } from '../../storage/uploaded-files.service';
import { readUploadedFileName, UploadTooLargeInterceptor } from './upload-too-large.interceptor';

/**
 * The one way a form uploads a file (FIN-21 QT-22): kept unattached until the record that takes
 * it is saved, which checks the permission of its module (QT-30). One never attached is removed
 * by the 02:00 job, and nobody reads it before: a file is read through the record holding it.
 */
/** Each upload is held in memory up to 20 MB: fewer per minute than the global limit. */
const UPLOAD_THROTTLE = { default: { limit: 20, ttl: 60_000 } };

@ApiTags('files')
@ApiBearerAuth()
@ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.UNAUTHORIZED, HttpStatus.TOO_MANY_REQUESTS)
@Controller('files')
export class FilesController {
  constructor(private readonly files: UploadedFilesService) {}

  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } },
  })
  @ApiEnvelope(StoredFileResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.PAYLOAD_TOO_LARGE, HttpStatus.SERVICE_UNAVAILABLE)
  @UseInterceptors(
    UploadTooLargeInterceptor,
    FileInterceptor('file', {
      limits: { fileSize: UPLOAD_FILE_MAX_BYTES, files: 1, fields: 0, parts: 1 },
    }),
  )
  @Throttle(UPLOAD_THROTTLE)
  @Post()
  upload(
    @UploadedFile() file: IUploadedFile | undefined,
    @CurrentUser() user: IAuthUser,
  ): Promise<IStoredFileRef> {
    const fileName = file ? readUploadedFileName(file.originalname) : '';
    if (!file || fileName.trim() === '') {
      throw new BadRequestException('A named file is required');
    }
    return this.files.upload(user.id, { fileName, bytes: file.buffer });
  }
}
