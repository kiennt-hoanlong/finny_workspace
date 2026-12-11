import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TEnv } from '../config/env.schema';

const KEY_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Keeps uploaded files (bank documents, FIN-01 QT-44.2 f) on the server's disk, in
 * `FILE_STORAGE_DIR`, each under a random key. What a file is, who may read it and when it goes are
 * decided by the module that stores it; nothing here is served publicly.
 */
@Injectable()
export class FileStorageService {
  private readonly directory: string;

  constructor(config: ConfigService<TEnv, true>) {
    this.directory = path.resolve(config.get('FILE_STORAGE_DIR', { infer: true }));
  }

  /** Answers the key to read the file with. */
  async save(bytes: Buffer): Promise<string> {
    const key = randomUUID();
    await mkdir(this.directory, { recursive: true });
    await writeFile(this.pathOf(key), bytes, { flag: 'wx' });
    return key;
  }

  async read(key: string): Promise<Buffer> {
    return readFile(this.pathOf(key));
  }

  /** A file already gone is no error: a removal may run again after a failure. */
  async remove(key: string): Promise<void> {
    await rm(this.pathOf(key), { force: true });
  }

  /** Only a key this service made: never a path that could leave the directory. */
  private pathOf(key: string): string {
    if (!KEY_PATTERN.test(key)) {
      throw new Error('This is not a storage key');
    }
    return path.join(this.directory, key);
  }
}
