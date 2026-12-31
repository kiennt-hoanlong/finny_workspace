import { Readable, Writable } from 'node:stream';
import { Bucket, Storage } from '@google-cloud/storage';
import { PassThroughClient } from 'google-auth-library';
import { IFileStore } from './file-store';

/** What the store needs of a bucket, so a test can hand it a fake one. */
type TBucket = Pick<Bucket, 'file'>;

/**
 * A Google Cloud Storage bucket. Objects are private: the bucket grants no public access and a
 * file is read only through the backend, by the module that stores it.
 */
export class GcsFileStore implements IFileStore {
  /**
   * `streamBucket` is the same bucket under a longer limit: the limit of a call covers its whole
   * body, so a file written or read for minutes would be cut by the one of an ordinary call.
   */
  constructor(
    private readonly bucket: TBucket,
    private readonly streamBucket: TBucket,
  ) {}

  async write(key: string, bytes: Buffer): Promise<void> {
    await this.bucket.file(key).save(bytes, {
      resumable: false,
      contentType: 'application/octet-stream',
      // A key already there is refused, never overwritten.
      preconditionOpts: { ifGenerationMatch: 0 },
    });
  }

  async read(key: string): Promise<Buffer> {
    const [bytes] = await this.bucket.file(key).download();
    return bytes;
  }

  openWrite(key: string): Writable {
    return this.streamBucket.file(key).createWriteStream({
      resumable: false,
      contentType: 'application/octet-stream',
      // A key already there is refused, never overwritten.
      preconditionOpts: { ifGenerationMatch: 0 },
    });
  }

  openRead(key: string): Readable {
    return this.streamBucket.file(key).createReadStream();
  }

  async remove(key: string): Promise<void> {
    await this.bucket.file(key).delete({ ignoreNotFound: true });
  }
}

/**
 * The bucket, reached with the Application Default Credentials of the machine (the service account
 * of the VM). Each request waits at most `timeoutMs` and is never sent again by the client: a
 * failed upload is answered to the user, who tries again (FIN-02 4.16 3m).
 */
export const openGcsBucket = ({
  bucketName,
  projectId,
  apiEndpoint,
  timeoutMs,
}: {
  bucketName: string;
  /** Empty: read from the machine (the metadata server of the VM). */
  projectId: string;
  /** Empty: Cloud Storage itself. An emulator (e2e suite) is reached without credentials. */
  apiEndpoint: string;
  timeoutMs: number;
}): Bucket =>
  new Storage({
    ...(projectId ? { projectId } : {}),
    // The client signs every request, even to another endpoint: an emulator takes none.
    ...(apiEndpoint ? { apiEndpoint, authClient: new PassThroughClient() } : {}),
    timeout: timeoutMs,
    retryOptions: { autoRetry: false },
  }).bucket(bucketName);
