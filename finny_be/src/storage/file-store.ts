import { Readable, Writable } from 'node:stream';

/** Where the bytes of uploaded files live; the key is chosen and checked by FileStorageService. */
export interface IFileStore {
  write(key: string, bytes: Buffer): Promise<void>;
  read(key: string): Promise<Buffer>;
  /** For a file too large to hold: written as it is made. An error of the store is emitted. */
  openWrite(key: string): Writable;
  /** For a file too large to hold: read as it is sent on. */
  openRead(key: string): Readable;
  /** A file already gone is no error: a removal may run again after a failure. */
  remove(key: string): Promise<void>;
}
