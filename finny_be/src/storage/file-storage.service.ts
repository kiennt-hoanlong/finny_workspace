import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TEnv } from '../config/env.schema';
import { IFileStore, LocalFileStore } from './file-store';
import { GcsFileStore, openGcsBucket } from './gcs-file-store';

const KEY_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Keeps uploaded files (bank documents, FIN-01 QT-44.2 f; the files of FIN-02 and FIN-21 forms),
 * each under a random key, in the store FILE_STORAGE_DRIVER names: the server's disk or a Google
 * Cloud Storage bucket. What a file is, who may read it and when it goes are decided by the module
 * that stores it; nothing here is served publicly.
 */
@Injectable()
export class FileStorageService {
  private readonly store: IFileStore;

  constructor(config: ConfigService<TEnv, true>) {
    this.store =
      config.get('FILE_STORAGE_DRIVER', { infer: true }) === 'gcs'
        ? new GcsFileStore(
            openGcsBucket({
              bucketName: config.get('GCS_BUCKET', { infer: true }),
              projectId: config.get('GCS_PROJECT_ID', { infer: true }),
              timeoutMs: config.get('FILE_STORAGE_TIMEOUT_MS', { infer: true }),
            }),
          )
        : new LocalFileStore(path.resolve(config.get('FILE_STORAGE_DIR', { infer: true })));
  }

  /** Answers the key to read the file with. */
  async save(bytes: Buffer): Promise<string> {
    const key = randomUUID();
    await this.store.write(key, bytes);
    return key;
  }

  async read(key: string): Promise<Buffer> {
    return this.store.read(this.checked(key));
  }

  /** A file already gone is no error: a removal may run again after a failure. */
  async remove(key: string): Promise<void> {
    await this.store.remove(this.checked(key));
  }

  /** Only a key this service made: never a path that could leave the directory. */
  private checked(key: string): string {
    if (!KEY_PATTERN.test(key)) {
      throw new Error('This is not a storage key');
    }
    return key;
  }
}
