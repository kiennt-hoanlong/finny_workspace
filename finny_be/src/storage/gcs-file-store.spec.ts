import { GcsFileStore } from './gcs-file-store';

describe('GcsFileStore', () => {
  const object = {
    save: jest.fn(),
    download: jest.fn(),
    delete: jest.fn(),
    createWriteStream: jest.fn(),
    createReadStream: jest.fn(),
  };
  const bucket = { file: jest.fn(() => object) };
  /** The same bucket under the longer limit a large file needs. */
  const streamBucket = { file: jest.fn(() => object) };
  const store = new GcsFileStore(
    bucket as unknown as ConstructorParameters<typeof GcsFileStore>[0],
    streamBucket as unknown as ConstructorParameters<typeof GcsFileStore>[1],
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('writes the bytes under the key, once, never served as a page', async () => {
    const bytes = Buffer.from('%PDF-1.7');

    await store.write('k-1', bytes);

    expect(bucket.file).toHaveBeenCalledWith('k-1');
    expect(object.save).toHaveBeenCalledWith(bytes, {
      resumable: false,
      contentType: 'application/octet-stream',
      // A key already there is refused, never overwritten.
      preconditionOpts: { ifGenerationMatch: 0 },
    });
  });

  it('reads the bytes back', async () => {
    object.download.mockResolvedValue([Buffer.from('one')]);

    await expect(store.read('k-1')).resolves.toEqual(Buffer.from('one'));
  });

  it('removes a file, one already gone being no error', async () => {
    await store.remove('k-1');

    expect(object.delete).toHaveBeenCalledWith({ ignoreNotFound: true });
  });

  it('opens a stream to write a large file under the key, once', () => {
    const stream = { on: jest.fn() };
    object.createWriteStream.mockReturnValue(stream);

    expect(store.openWrite('k-2')).toBe(stream);
    // Not under the limit of an ordinary call, which would cut a file that takes minutes.
    expect(streamBucket.file).toHaveBeenCalledWith('k-2');
    expect(bucket.file).not.toHaveBeenCalled();
    expect(object.createWriteStream).toHaveBeenCalledWith({
      resumable: false,
      contentType: 'application/octet-stream',
      preconditionOpts: { ifGenerationMatch: 0 },
    });
  });

  it('opens a stream to read a file without holding it', () => {
    const stream = { on: jest.fn() };
    object.createReadStream.mockReturnValue(stream);

    expect(store.openRead('k-2')).toBe(stream);
    expect(streamBucket.file).toHaveBeenCalledWith('k-2');
    expect(bucket.file).not.toHaveBeenCalled();
  });
});
