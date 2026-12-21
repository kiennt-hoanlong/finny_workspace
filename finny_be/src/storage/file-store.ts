/** Where the bytes of uploaded files live; the key is chosen and checked by FileStorageService. */
export interface IFileStore {
  write(key: string, bytes: Buffer): Promise<void>;
  read(key: string): Promise<Buffer>;
  /** A file already gone is no error: a removal may run again after a failure. */
  remove(key: string): Promise<void>;
}
