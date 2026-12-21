import { EStoredFilePurpose } from '@finny/shared';
import { ConfigService } from '@nestjs/config';
import { TEnv } from '../config/env.schema';
import { BANK_DOCUMENT_FOLDER, FileStorageService } from './file-storage.service';
import { openGcsBucket } from './gcs-file-store';

/** A bucket held in memory: the objects it keeps, by name. */
const objects = new Map<string, Buffer>();
const fakeBucket = {
  file: (name: string) => ({
    save: (bytes: Buffer): Promise<void> => {
      objects.set(name, bytes);
      return Promise.resolve();
    },
    download: (): Promise<[Buffer]> => {
      const bytes = objects.get(name);
      return bytes ? Promise.resolve([bytes]) : Promise.reject(new Error('No such object'));
    },
    delete: (): Promise<void> => {
      objects.delete(name);
      return Promise.resolve();
    },
  }),
};

jest.mock('./gcs-file-store', () => ({
  ...jest.requireActual<object>('./gcs-file-store'),
  openGcsBucket: jest.fn(() => fakeBucket),
}));

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const { FiscalYearDocument } = EStoredFilePurpose;

describe('FileStorageService', () => {
  const env: Partial<TEnv> = {
    GCS_BUCKET: 'finny-storage',
    GCS_PROJECT_ID: '',
    GCS_API_ENDPOINT: '',
    FILE_STORAGE_TIMEOUT_MS: 60_000,
  };
  let storage: FileStorageService;

  beforeEach(() => {
    objects.clear();
    storage = new FileStorageService({
      get: (name: keyof TEnv) => env[name],
    } as unknown as ConfigService<TEnv, true>);
  });

  it('opens the bucket the settings name, with their timeout', () => {
    expect(openGcsBucket).toHaveBeenCalledWith({
      bucketName: 'finny-storage',
      projectId: '',
      apiEndpoint: '',
      timeoutMs: 60_000,
    });
  });

  it('gives back the bytes it kept, under a key it chose in the folder of what it is for', async () => {
    const bytes = Buffer.from('%PDF-1.7 tax notice');

    const key = await storage.save(bytes, FiscalYearDocument);

    expect(key).toMatch(new RegExp(`^fiscal-year-document/${UUID}$`));
    expect([...objects.keys()]).toEqual([key]);
    await expect(storage.read(key)).resolves.toEqual(bytes);
  });

  it('keeps a bank document, which has no purpose, in its own folder', async () => {
    const key = await storage.save(Buffer.from('%PDF-1.7 bank'), BANK_DOCUMENT_FOLDER);

    expect(key).toMatch(new RegExp(`^bank-document/${UUID}$`));
  });

  it('still reads and removes a file kept before the folders, at the root', async () => {
    const key = '0b9e3f1a-5c2d-4e8f-9a7b-1c2d3e4f5a6b';
    objects.set(key, Buffer.from('old'));

    await expect(storage.read(key)).resolves.toEqual(Buffer.from('old'));
    await storage.remove(key);
    expect(objects.size).toBe(0);
  });

  it('keeps two files apart', async () => {
    const first = await storage.save(Buffer.from('one'), FiscalYearDocument);
    const second = await storage.save(Buffer.from('two'), FiscalYearDocument);

    expect(first).not.toBe(second);
    await expect(storage.read(first)).resolves.toEqual(Buffer.from('one'));
  });

  it('removes a file, and removing it twice is no error', async () => {
    const key = await storage.save(Buffer.from('gone'), FiscalYearDocument);

    await storage.remove(key);
    await storage.remove(key);

    expect(objects.size).toBe(0);
  });

  it('never touches an object of another shape, whatever key it is given', async () => {
    const id = '0b9e3f1a-5c2d-4e8f-9a7b-1c2d3e4f5a6b';
    await expect(storage.read('../etc/passwd')).rejects.toThrow(/storage key/);
    await expect(storage.remove('/etc/passwd')).rejects.toThrow(/storage key/);
    await expect(storage.read(`../${id}`)).rejects.toThrow(/storage key/);
    await expect(storage.read(`a/b/${id}`)).rejects.toThrow(/storage key/);
  });
});
