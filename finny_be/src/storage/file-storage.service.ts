import { randomUUID } from 'node:crypto';
import { Readable, Writable } from 'node:stream';
import { EStoredFilePurpose } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TEnv } from '../config/env.schema';
import { IFileStore } from './file-store';
import { GcsFileStore, openGcsBucket } from './gcs-file-store';

/**
 * A key is `<folder>/<uuid>`. A key without a folder is one kept before files were split by what
 * they are for, and is still read and removed.
 */
const KEY_PATTERN =
  /^(?:[a-z]+(?:-[a-z]+)*\/)?[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Files of FIN-01 kept before the FIN-13 purposes, so with none: their own folders. */
export const BANK_DOCUMENT_FOLDER = 'BANK_DOCUMENT';
export const COMPANY_EVIDENCE_FOLDER = 'COMPANY_EVIDENCE';
/** FIN-21 UC-04: the file of an audit log export, kept a day for whoever asked for it. */
export const AUDIT_EXPORT_FOLDER = 'AUDIT_EXPORT';

/** What a file is for, which names its folder in the store. */
export type TStorageFolder =
  | EStoredFilePurpose
  | typeof BANK_DOCUMENT_FOLDER
  | typeof COMPANY_EVIDENCE_FOLDER
  | typeof AUDIT_EXPORT_FOLDER;

/** `FISCAL_YEAR_DOCUMENT` is kept under `fiscal-year-document/`. */
const folderName = (folder: TStorageFolder): string => folder.toLowerCase().replaceAll('_', '-');

/** What the key of every file of the folder starts with. */
export const folderPrefix = (folder: TStorageFolder): string => `${folderName(folder)}/`;

/**
 * Keeps uploaded files (bank documents, FIN-01 QT-44.2 f; the files of FIN-02, FIN-13 and FIN-21
 * forms) in the Google Cloud Storage bucket GCS_BUCKET, each under a random key in the folder of
 * what it is for. What a file is, who may read it and when it goes are decided by the module that
 * stores it; nothing here is served publicly.
 */
@Injectable()
export class FileStorageService {
  private readonly store: IFileStore;

  constructor(config: ConfigService<TEnv, true>) {
    const open = (timeoutMs: number) =>
      openGcsBucket({
        bucketName: config.get('GCS_BUCKET', { infer: true }),
        projectId: config.get('GCS_PROJECT_ID', { infer: true }),
        apiEndpoint: config.get('GCS_API_ENDPOINT', { infer: true }),
        timeoutMs,
      });
    this.store = new GcsFileStore(
      open(config.get('FILE_STORAGE_TIMEOUT_MS', { infer: true })),
      open(config.get('FILE_STREAM_TIMEOUT_MS', { infer: true })),
    );
  }

  /** Answers the key to read the file with: a random name in the folder of what it is for. */
  async save(bytes: Buffer, folder: TStorageFolder): Promise<string> {
    const key = `${folderPrefix(folder)}${randomUUID()}`;
    await this.store.write(key, bytes);
    return key;
  }

  /** A file written as it is made: the key to read it with, and where to write it. */
  openWrite(folder: TStorageFolder): { key: string; stream: Writable } {
    const key = `${folderPrefix(folder)}${randomUUID()}`;
    return { key, stream: this.store.openWrite(key) };
  }

  openRead(key: string): Readable {
    return this.store.openRead(this.checked(key));
  }

  async read(key: string): Promise<Buffer> {
    return this.store.read(this.checked(key));
  }

  /** A file already gone is no error: a removal may run again after a failure. */
  async remove(key: string): Promise<void> {
    await this.store.remove(this.checked(key));
  }

  /** Only a key this service made: one folder at most, never a path of another shape. */
  private checked(key: string): string {
    if (!KEY_PATTERN.test(key)) {
      throw new Error('This is not a storage key');
    }
    return key;
  }
}
