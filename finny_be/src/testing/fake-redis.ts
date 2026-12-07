type TArgument = string | number;
type TReply = [error: Error | null, result: unknown];

interface IEntry {
  value: string | Map<string, string>;
  /** On the fake's clock, in milliseconds. Absent when the key never expires. */
  expiresAt?: number;
}

/** What `multi()` returns: commands queue up and run together on `exec()`. */
export interface IFakeRedisMulti {
  incr(key: string): IFakeRedisMulti;
  expire(key: string, seconds: number, mode?: string): IFakeRedisMulti;
  ttl(key: string): IFakeRedisMulti;
  hset(key: string, fields: Record<string, TArgument>): IFakeRedisMulti;
  hget(key: string, field: string): IFakeRedisMulti;
  hincrby(key: string, field: string, increment: number): IFakeRedisMulti;
  set(key: string, value: TArgument, ...options: TArgument[]): IFakeRedisMulti;
  del(...keys: string[]): IFakeRedisMulti;
  exec(): Promise<TReply[]>;
}

const WRONG_TYPE = 'WRONGTYPE Operation against a key holding the wrong kind of value';

const toInteger = (value: string, message: string): number => {
  if (!/^-?\d+$/.test(value)) {
    throw new Error(message);
  }
  return Number(value);
};

/** Answers like the client does: the result, or the error of the command, as a promise. */
const reply = <T>(command: () => T): Promise<T> =>
  new Promise((resolve) => {
    resolve(command());
  });

/**
 * In-memory stand-in for the ioredis client, for specs. It has only the commands the auth
 * services call, with the behaviour Redis documents for them. An option it does not know throws
 * instead of being ignored, so a spec cannot pass on a command that Redis would treat differently.
 *
 * Time comes from `now` (milliseconds), so a spec moves the clock instead of waiting.
 */
export class FakeRedis {
  /** Every command that ran, in order, with its arguments as Redis would receive them. */
  readonly commands: string[][] = [];
  private readonly entries = new Map<string, IEntry>();

  constructor(private readonly now: () => number = () => Date.now()) {}

  set(key: string, value: TArgument, ...options: TArgument[]): Promise<'OK' | null> {
    return reply(() => this.runSet(key, value, options));
  }

  ttl(key: string): Promise<number> {
    return reply(() => this.runTtl(key));
  }

  del(...keys: string[]): Promise<number> {
    return reply(() => this.runDel(keys));
  }

  expire(key: string, seconds: number, mode?: string): Promise<number> {
    return reply(() => this.runExpire(key, seconds, mode));
  }

  hget(key: string, field: string): Promise<string | null> {
    return reply(() => this.runHget(key, field));
  }

  hincrby(key: string, field: string, increment: number): Promise<number> {
    return reply(() => this.runHincrby(key, field, increment));
  }

  multi(): IFakeRedisMulti {
    const queued: (() => unknown)[] = [];
    const queue = (command: () => unknown): IFakeRedisMulti => {
      queued.push(command);
      return transaction;
    };
    const transaction: IFakeRedisMulti = {
      incr: (key) => queue(() => this.runIncr(key)),
      expire: (key, seconds, mode) => queue(() => this.runExpire(key, seconds, mode)),
      ttl: (key) => queue(() => this.runTtl(key)),
      hset: (key, fields) => queue(() => this.runHset(key, fields)),
      hget: (key, field) => queue(() => this.runHget(key, field)),
      hincrby: (key, field, increment) => queue(() => this.runHincrby(key, field, increment)),
      set: (key, value, ...options) => queue(() => this.runSet(key, value, options)),
      del: (...keys) => queue(() => this.runDel(keys)),
      // A command that fails does not stop the ones after it: each gets its own pair.
      exec: () =>
        reply(() =>
          queued.map((command): TReply => {
            try {
              return [null, command()];
            } catch (error) {
              return [error instanceof Error ? error : new Error(String(error)), undefined];
            }
          }),
        ),
    };
    return transaction;
  }

  private runSet(key: string, value: TArgument, options: TArgument[]): 'OK' | null {
    this.record('set', key, value, ...options);
    let expiresAt: number | undefined;
    let onlyIfAbsent = false;
    for (let index = 0; index < options.length; index += 1) {
      const option = String(options[index]).toUpperCase();
      if (option === 'EX') {
        index += 1;
        const seconds = Number(options[index]);
        if (!Number.isInteger(seconds) || seconds <= 0) {
          throw new Error("ERR invalid expire time in 'set' command");
        }
        expiresAt = this.now() + seconds * 1000;
      } else if (option === 'NX') {
        onlyIfAbsent = true;
      } else {
        throw new Error(`FakeRedis does not implement SET ${option}`);
      }
    }
    if (onlyIfAbsent && this.find(key)) {
      return null;
    }
    // SET replaces the value whatever its type and, without KEEPTTL, drops the old expiry.
    this.entries.set(key, { value: String(value), expiresAt });
    return 'OK';
  }

  private runTtl(key: string): number {
    this.record('ttl', key);
    const entry = this.find(key);
    if (!entry) {
      return -2;
    }
    if (entry.expiresAt === undefined) {
      return -1;
    }
    // Redis rounds the milliseconds that are left to the nearest second.
    return Math.round((entry.expiresAt - this.now()) / 1000);
  }

  private runDel(keys: string[]): number {
    this.record('del', ...keys);
    return keys.filter((key) => this.find(key) !== undefined && this.entries.delete(key)).length;
  }

  private runIncr(key: string): number {
    this.record('incr', key);
    const entry = this.find(key);
    if (!entry) {
      this.entries.set(key, { value: '1' });
      return 1;
    }
    if (typeof entry.value !== 'string') {
      throw new Error(WRONG_TYPE);
    }
    const next = toInteger(entry.value, 'ERR value is not an integer or out of range') + 1;
    entry.value = String(next);
    return next;
  }

  private runExpire(key: string, seconds: number, mode?: string): number {
    this.record('expire', key, seconds, ...(mode === undefined ? [] : [mode]));
    if (mode !== undefined && mode.toUpperCase() !== 'NX') {
      throw new Error(`FakeRedis does not implement EXPIRE ${mode}`);
    }
    const entry = this.find(key);
    // NX: only a key that has no expiry yet gets one.
    if (!entry || (mode !== undefined && entry.expiresAt !== undefined)) {
      return 0;
    }
    entry.expiresAt = this.now() + seconds * 1000;
    return 1;
  }

  private runHset(key: string, fields: Record<string, TArgument>): number {
    this.record('hset', key, ...Object.entries(fields).flat());
    const hash = this.hashAt(key) ?? this.createHash(key);
    let added = 0;
    for (const [field, value] of Object.entries(fields)) {
      added += hash.has(field) ? 0 : 1;
      hash.set(field, String(value));
    }
    return added;
  }

  private runHget(key: string, field: string): string | null {
    this.record('hget', key, field);
    return this.hashAt(key)?.get(field) ?? null;
  }

  private runHincrby(key: string, field: string, increment: number): number {
    this.record('hincrby', key, field, increment);
    // A missing key or field counts from 0, and the hash it creates has no expiry.
    const hash = this.hashAt(key) ?? this.createHash(key);
    const next = toInteger(hash.get(field) ?? '0', 'ERR hash value is not an integer') + increment;
    hash.set(field, String(next));
    return next;
  }

  private record(name: string, ...args: TArgument[]): void {
    this.commands.push([name, ...args.map(String)]);
  }

  /** The entry at `key` if it is still alive. An expired key is gone, as in Redis. */
  private find(key: string): IEntry | undefined {
    const entry = this.entries.get(key);
    if (entry?.expiresAt !== undefined && entry.expiresAt <= this.now()) {
      this.entries.delete(key);
      return undefined;
    }
    return entry;
  }

  private hashAt(key: string): Map<string, string> | undefined {
    const value = this.find(key)?.value;
    if (typeof value === 'string') {
      throw new Error(WRONG_TYPE);
    }
    return value;
  }

  private createHash(key: string): Map<string, string> {
    const hash = new Map<string, string>();
    this.entries.set(key, { value: hash });
    return hash;
  }
}
