import { randomBytes } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { TEnv } from '../../config/env.schema';
import { PiiHashService } from './pii-hash.service';

const hasherWith = (key: string): PiiHashService =>
  new PiiHashService({ get: () => key } as unknown as ConfigService<TEnv, true>);

const newKey = (): string => randomBytes(32).toString('base64');

describe('PiiHashService', () => {
  const hasher = hasherWith(newKey());
  const CITIZEN_ID = '001099012345';

  it('gives one number the same hash every time, so two records holding it can be found', () => {
    expect(hasher.hash(CITIZEN_ID)).toBe(hasher.hash(CITIZEN_ID));
  });

  it('gives two numbers different hashes', () => {
    expect(hasher.hash(CITIZEN_ID)).not.toBe(hasher.hash('001099012346'));
  });

  it('keeps nothing of the number readable', () => {
    const hash = hasher.hash(CITIZEN_ID);

    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toContain(CITIZEN_ID.slice(-4));
  });

  it('depends on the key, so a leaked table cannot be checked against guessed numbers', () => {
    expect(hasherWith(newKey()).hash(CITIZEN_ID)).not.toBe(hasher.hash(CITIZEN_ID));
  });

  it('hashes nothing for an empty number: an empty field never matches another (QT-21 f)', () => {
    expect(hasher.hashOrNull(null)).toBeNull();
    expect(hasher.hashOrNull('')).toBeNull();
    expect(hasher.hashOrNull(CITIZEN_ID)).toBe(hasher.hash(CITIZEN_ID));
  });
});
