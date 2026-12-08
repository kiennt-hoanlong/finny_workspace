import { FakeRedis } from './fake-redis';

/**
 * The specs of the auth services are only as good as this fake. These tests pin the Redis
 * behaviour those specs lean on, so a change to the fake cannot quietly make them pass.
 */
describe('FakeRedis', () => {
  let now: number;
  let redis: FakeRedis;
  const advance = (seconds: number): void => {
    now += seconds * 1000;
  };

  beforeEach(() => {
    now = 0;
    redis = new FakeRedis(() => now);
  });

  it('ttl tells a missing key (-2) from one that never expires (-1) and counts the rest down', async () => {
    await redis.set('forever', '1');
    await redis.set('timed', '1', 'EX', 60);

    expect(await redis.ttl('missing')).toBe(-2);
    expect(await redis.ttl('forever')).toBe(-1);
    expect(await redis.ttl('timed')).toBe(60);

    advance(45);
    expect(await redis.ttl('timed')).toBe(15);

    advance(15);
    expect(await redis.ttl('timed')).toBe(-2);
  });

  it('set NX leaves a live key alone and takes its place once it has expired', async () => {
    expect(await redis.set('key', 'first', 'EX', 60, 'NX')).toBe('OK');

    advance(59);
    expect(await redis.set('key', 'second', 'EX', 60, 'NX')).toBeNull();
    expect(await redis.ttl('key')).toBe(1);

    advance(1);
    expect(await redis.set('key', 'third', 'EX', 60, 'NX')).toBe('OK');
    expect(await redis.ttl('key')).toBe(60);
  });

  it('expire NX keeps the first deadline, a plain expire moves it', async () => {
    await redis.multi().incr('counter').expire('counter', 60, 'NX').exec();
    advance(50);

    const [incremented, expired] = await redis
      .multi()
      .incr('counter')
      .expire('counter', 60, 'NX')
      .exec();
    expect(incremented).toEqual([null, 2]);
    expect(expired).toEqual([null, 0]);
    expect(await redis.ttl('counter')).toBe(10);

    expect(await redis.multi().expire('counter', 60).exec()).toEqual([[null, 1]]);
    expect(await redis.ttl('counter')).toBe(60);
  });

  it('ttl inside a transaction sees what the commands before it did', async () => {
    const takeTry = (): ReturnType<FakeRedis['multi']> =>
      redis.multi().incr('counter').expire('counter', 60, 'NX').ttl('counter');

    expect(await takeTry().exec()).toEqual([
      [null, 1],
      [null, 1],
      [null, 60],
    ]);

    advance(20);
    expect(await takeTry().exec()).toEqual([
      [null, 2],
      [null, 0],
      [null, 40],
    ]);
  });

  it('expire outside a transaction moves the deadline of a live key and answers 0 for one that is gone', async () => {
    await redis.set('key', '1', 'EX', 60);
    advance(50);

    expect(await redis.expire('key', 60)).toBe(1);
    expect(await redis.ttl('key')).toBe(60);
    expect(await redis.expire('key', 600, 'NX')).toBe(0);
    expect(await redis.ttl('key')).toBe(60);
    expect(await redis.expire('missing', 60)).toBe(0);

    advance(60);
    expect(await redis.expire('key', 60)).toBe(0);
    expect(await redis.ttl('key')).toBe(-2);
  });

  it('exec runs nothing before it is called and answers one [error, result] pair per command', async () => {
    await redis.multi().hset('hash', { field: 'text' }).exec();
    const transaction = redis.multi().incr('hash').set('other', '1').del('other', 'missing');
    expect(await redis.ttl('other')).toBe(-2);

    const [failed, ...others] = await transaction.exec();

    // INCR on a hash fails, and the commands after it still run.
    expect(failed?.[0]?.message).toMatch(/^WRONGTYPE/);
    expect(failed?.[1]).toBeUndefined();
    expect(others).toEqual([
      [null, 'OK'],
      [null, 1],
    ]);
  });

  it('hincrby counts from the stored field and creates a hash that never expires when there is none', async () => {
    await redis.multi().hset('otp', { codeHash: 'abc', attempts: 0 }).expire('otp', 60).exec();

    expect(await redis.hincrby('otp', 'attempts', 1)).toBe(1);
    expect(await redis.hincrby('otp', 'attempts', 1)).toBe(2);
    expect(await redis.hget('otp', 'codeHash')).toBe('abc');
    expect(await redis.ttl('otp')).toBe(60);

    expect(await redis.hincrby('new', 'attempts', 1)).toBe(1);
    expect(await redis.hget('new', 'codeHash')).toBeNull();
    expect(await redis.ttl('new')).toBe(-1);
  });

  it('del removes every kind of key and counts only the ones that existed', async () => {
    await redis.set('text', '1');
    await redis.multi().hset('hash', { field: 1 }).exec();

    expect(await redis.del('text', 'hash', 'missing')).toBe(2);
    expect(await redis.hget('hash', 'field')).toBeNull();
    expect(await redis.del('text')).toBe(0);
  });

  it('rejects an option it does not implement instead of ignoring it', async () => {
    await expect(redis.set('key', '1', 'PX', 500)).rejects.toThrow('does not implement SET PX');
    await expect(redis.set('key', '1', 'EX', 0)).rejects.toThrow('invalid expire time');
  });

  it('logs each command with its arguments, in the order they ran', async () => {
    await redis.set('key', '1', 'EX', 60, 'NX');
    await redis.multi().hset('hash', { field: 2 }).expire('hash', 30).exec();

    expect(redis.commands).toEqual([
      ['set', 'key', '1', 'EX', '60', 'NX'],
      ['hset', 'hash', 'field', '2'],
      ['expire', 'hash', '30'],
    ]);
  });
});
