import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

/** Where the bytes of uploaded files live; the key is chosen and checked by FileStorageService. */
export interface IFileStore {
  write(key: string, bytes: Buffer): Promise<void>;
  read(key: string): Promise<Buffer>;
  /** A file already gone is no error: a removal may run again after a failure. */
  remove(key: string): Promise<void>;
}

/** The disk of the server, in one directory (development and tests). */
export class LocalFileStore implements IFileStore {
  constructor(private readonly directory: string) {}

  async write(key: string, bytes: Buffer): Promise<void> {
    await mkdir(this.directory, { recursive: true });
    await writeFile(path.join(this.directory, key), bytes, { flag: 'wx' });
  }

  async read(key: string): Promise<Buffer> {
    return readFile(path.join(this.directory, key));
  }

  async remove(key: string): Promise<void> {
    await rm(path.join(this.directory, key), { force: true });
  }
}
