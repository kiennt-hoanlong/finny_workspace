import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ConfigService } from '@nestjs/config';
import { TEnv } from '../config/env.schema';
import { FileStorageService } from './file-storage.service';

describe('FileStorageService', () => {
  let directory: string;
  let storage: FileStorageService;

  beforeEach(async () => {
    directory = await mkdtemp(path.join(tmpdir(), 'finny-storage-'));
    const env: Partial<TEnv> = { FILE_STORAGE_DRIVER: 'local', FILE_STORAGE_DIR: directory };
    storage = new FileStorageService({
      get: (name: keyof TEnv) => env[name],
    } as unknown as ConfigService<TEnv, true>);
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  it('gives back the bytes it kept, under a key it chose', async () => {
    const bytes = Buffer.from('%PDF-1.7 bank document');

    const key = await storage.save(bytes);

    expect(key).toMatch(/^[0-9a-f-]{36}$/);
    await expect(storage.read(key)).resolves.toEqual(bytes);
  });

  it('keeps two files apart', async () => {
    const first = await storage.save(Buffer.from('one'));
    const second = await storage.save(Buffer.from('two'));

    expect(first).not.toBe(second);
    await expect(storage.read(first)).resolves.toEqual(Buffer.from('one'));
  });

  it('removes a file, and removing it twice is no error', async () => {
    const key = await storage.save(Buffer.from('gone'));

    await storage.remove(key);
    await storage.remove(key);

    expect(await readdir(directory)).toEqual([]);
  });

  it('never reads outside its directory, whatever key it is given', async () => {
    await expect(storage.read('../etc/passwd')).rejects.toThrow(/storage key/);
    await expect(storage.remove('/etc/passwd')).rejects.toThrow(/storage key/);
  });
});
