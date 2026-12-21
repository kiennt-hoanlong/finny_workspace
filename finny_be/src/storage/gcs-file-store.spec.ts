import { GcsFileStore } from './gcs-file-store';

describe('GcsFileStore', () => {
  const object = { save: jest.fn(), download: jest.fn(), delete: jest.fn() };
  const bucket = { file: jest.fn(() => object) };
  const store = new GcsFileStore(
    bucket as unknown as ConstructorParameters<typeof GcsFileStore>[0],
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
});
