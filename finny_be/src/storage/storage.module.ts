import { Module } from '@nestjs/common';
import { FileStorageService } from './file-storage.service';
import { UploadedFilesService } from './uploaded-files.service';

@Module({
  providers: [FileStorageService, UploadedFilesService],
  exports: [FileStorageService, UploadedFilesService],
})
export class StorageModule {}
