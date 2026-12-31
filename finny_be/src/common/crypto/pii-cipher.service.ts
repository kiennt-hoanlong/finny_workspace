import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TEnv } from '../../config/env.schema';

const ALGORITHM = 'aes-256-gcm';
/** Names the key a value was encrypted with, so the key can be replaced later. */
const KEY_VERSION = 'v1';
const IV_BYTES = 12;
const TAG_BYTES = 16;
const ENCODING = 'base64url';

/**
 * Encrypts personal data (identity numbers, bank accounts) before it is stored, one value at a
 * time. A stored value reads `v1:<iv>:<tag>:<ciphertext>`. Every call uses a fresh IV, so two rows
 * holding the same number do not look alike, and a value changed in the database fails to decrypt
 * instead of giving a wrong number.
 *
 * Losing the key loses the data: database backups hold only the encrypted form.
 */
@Injectable()
export class PiiCipherService {
  private readonly key: Buffer;

  constructor(config: ConfigService<TEnv, true>) {
    const encoded: string = config.get('PII_ENCRYPTION_KEY', { infer: true });
    this.key = Buffer.from(encoded, 'base64');
  }

  encrypt(value: string): string {
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv(ALGORITHM, this.key, iv, { authTagLength: TAG_BYTES });
    const ciphertext = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    return [KEY_VERSION, iv, cipher.getAuthTag(), ciphertext]
      .map((part) => (typeof part === 'string' ? part : part.toString(ENCODING)))
      .join(':');
  }

  /**
   * Whether a value has the stored form, without reading it: an audit line written before a field
   * was encrypted holds the number as it was typed.
   */
  isEncrypted(stored: string): boolean {
    const parts = stored.split(':');
    return parts.length === 4 && parts[0] === KEY_VERSION;
  }

  /** Throws when the value is not in the stored form, was changed, or belongs to another key. */
  decrypt(stored: string): string {
    const [version, iv, tag, ciphertext, ...rest] = stored.split(':');
    if (
      version !== KEY_VERSION ||
      iv === undefined ||
      tag === undefined ||
      ciphertext === undefined ||
      rest.length > 0
    ) {
      throw new Error('This is not an encrypted value');
    }
    const ivBytes = Buffer.from(iv, ENCODING);
    const tagBytes = Buffer.from(tag, ENCODING);
    // A shorter tag would still be accepted by GCM, and be far easier to forge.
    if (ivBytes.length !== IV_BYTES || tagBytes.length !== TAG_BYTES) {
      throw new Error('This is not an encrypted value');
    }
    const decipher = createDecipheriv(ALGORITHM, this.key, ivBytes, { authTagLength: TAG_BYTES });
    decipher.setAuthTag(tagBytes);
    return Buffer.concat([
      decipher.update(Buffer.from(ciphertext, ENCODING)),
      decipher.final(),
    ]).toString('utf8');
  }
}
