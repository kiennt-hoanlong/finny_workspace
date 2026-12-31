import { randomBytes } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { TEnv } from '../../config/env.schema';
import { PiiCipherService } from './pii-cipher.service';

const cipherWith = (key: string): PiiCipherService =>
  new PiiCipherService({ get: () => key } as unknown as ConfigService<TEnv, true>);

const newKey = (): string => randomBytes(32).toString('base64');

describe('PiiCipherService', () => {
  const cipher = cipherWith(newKey());
  const CITIZEN_ID = '001099012345';

  it('gives back the value it encrypted', () => {
    expect(cipher.decrypt(cipher.encrypt(CITIZEN_ID))).toBe(CITIZEN_ID);
  });

  it('keeps accents and an empty value intact', () => {
    expect(cipher.decrypt(cipher.encrypt('Nguyễn Thị Ánh'))).toBe('Nguyễn Thị Ánh');
    expect(cipher.decrypt(cipher.encrypt(''))).toBe('');
  });

  it('tells a stored value from one typed in, without the key', () => {
    expect(cipher.isEncrypted(cipher.encrypt(CITIZEN_ID))).toBe(true);
    expect(cipher.isEncrypted(CITIZEN_ID)).toBe(false);
    expect(cipher.isEncrypted('0011-0098:7654')).toBe(false);
    expect(cipher.isEncrypted('')).toBe(false);
  });

  it('stores nothing of the value in a readable form', () => {
    const stored = cipher.encrypt(CITIZEN_ID);

    expect(stored).not.toContain(CITIZEN_ID);
    expect(stored).not.toContain(CITIZEN_ID.slice(-4));
    expect(stored.startsWith('v1:')).toBe(true);
  });

  it('encrypts the same value differently each time, so equal values cannot be spotted', () => {
    expect(cipher.encrypt(CITIZEN_ID)).not.toBe(cipher.encrypt(CITIZEN_ID));
  });

  describe('refuses to decrypt', () => {
    it('a value that was changed after it was stored', () => {
      const stored = cipher.encrypt(CITIZEN_ID);
      const last = stored.at(-1) === 'A' ? 'B' : 'A';

      expect(() => cipher.decrypt(`${stored.slice(0, -1)}${last}`)).toThrow();
    });

    it('a value whose authentication tag was cut short', () => {
      const [version = '', iv = '', tag = '', ciphertext = ''] = cipher
        .encrypt(CITIZEN_ID)
        .split(':');
      const shortTag = Buffer.from(tag, 'base64url').subarray(0, 4).toString('base64url');

      expect(() => cipher.decrypt([version, iv, shortTag, ciphertext].join(':'))).toThrow(
        /not an encrypted value/,
      );
    });

    it('a value whose IV does not have the expected length', () => {
      const [version = '', , tag = '', ciphertext = ''] = cipher.encrypt(CITIZEN_ID).split(':');
      const longIv = Buffer.alloc(16, 1).toString('base64url');

      expect(() => cipher.decrypt([version, longIv, tag, ciphertext].join(':'))).toThrow(
        /not an encrypted value/,
      );
    });

    it('a value encrypted with another key', () => {
      expect(() => cipherWith(newKey()).decrypt(cipher.encrypt(CITIZEN_ID))).toThrow();
    });

    it.each([['plain text'], ['v2:a:b:c'], ['v1:only-two:parts']])(
      'a value that is not in the stored form: %s',
      (value) => {
        expect(() => cipher.decrypt(value)).toThrow(/not an encrypted value/);
      },
    );
  });
});
