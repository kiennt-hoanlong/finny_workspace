import { createHmac } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TEnv } from '../../config/env.schema';

/**
 * A keyed hash of a personal number (citizen id, tax code, social insurance, bank account), stored
 * next to its ciphertext. The ciphertext differs every time, so only the hash tells that two
 * records hold the same number (FIN-01 QT-21 f, QT-44.4, QT-44.7b). The key is not the encryption
 * key: without it, a copy of the table cannot be checked against guessed numbers.
 *
 * Hash the normalised value: the same number typed two ways must give one hash.
 */
@Injectable()
export class PiiHashService {
  private readonly key: Buffer;

  constructor(config: ConfigService<TEnv, true>) {
    const encoded: string = config.get('PII_HASH_KEY', { infer: true });
    this.key = Buffer.from(encoded, 'base64');
  }

  hash(value: string): string {
    return createHmac('sha256', this.key).update(value, 'utf8').digest('hex');
  }

  /** An empty number has no hash, so it never equals another empty one. */
  hashOrNull(value: string | null): string | null {
    return value ? this.hash(value) : null;
  }
}
