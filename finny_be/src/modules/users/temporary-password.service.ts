import { randomInt } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';

// FIN-01 QT-04 c.
const VALID_HOURS = 24;
const LENGTH = 12;
// Without the characters people confuse when they copy from a mail: 0 O, 1 l I.
const LETTERS = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
const DIGITS = '23456789';

export interface ITemporaryPassword {
  password: string;
  passwordHash: string;
  validUntil: Date;
}

const pick = (alphabet: string): string => alphabet.charAt(randomInt(alphabet.length));

@Injectable()
export class TemporaryPasswordService {
  /**
   * A password the system makes up (FIN-01 QT-04 a): nobody chooses it and nobody but the
   * account owner sees it. Hash it before a transaction opens: hashing is slow on purpose.
   */
  async create(): Promise<ITemporaryPassword> {
    // One letter and one digit at least, as every password must have (QT-03 a).
    const characters = [
      pick(LETTERS),
      pick(DIGITS),
      ...Array.from({ length: LENGTH - 2 }, () => pick(LETTERS + DIGITS)),
    ];
    for (let index = characters.length - 1; index > 0; index -= 1) {
      const other = randomInt(index + 1);
      const [current, swapped] = [characters[index], characters[other]];
      if (current !== undefined && swapped !== undefined) {
        characters[index] = swapped;
        characters[other] = current;
      }
    }
    const password = characters.join('');
    return {
      password,
      passwordHash: await argon2.hash(password),
      validUntil: new Date(Date.now() + VALID_HOURS * 3_600_000),
    };
  }
}
