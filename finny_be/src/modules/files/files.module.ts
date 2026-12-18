import { Module } from '@nestjs/common';
import { StorageModule } from '../../storage/storage.module';
import { FilesController } from './files.controller';

/** `POST /files`: the uploads of every form. */
@Module({
  imports: [StorageModule],
  controllers: [FilesController],
})
export class FilesModule {}
