import { TurnQueue, TurnTimeoutError } from './turn-queue';

const deferred = () => {
  let finish = (): void => undefined;
  const done = new Promise<void>((resolve) => {
    finish = resolve;
  });
  return { done, finish: () => finish() };
};

describe('TurnQueue', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('runs one work at a time, in the order they came', async () => {
    const queue = new TurnQueue(1_000);
    const seen: string[] = [];
    const works = ['a', 'b', 'c'].map((name) => ({ name, ...deferred() }));
    const runs = works.map(({ name, done }) =>
      queue.run(async () => {
        seen.push(`${name} starts`);
        await done;
        seen.push(`${name} ends`);
        return name;
      }),
    );

    [...works].reverse().forEach(({ finish }) => {
      finish();
    });

    expect(await Promise.all(runs)).toEqual(['a', 'b', 'c']);
    expect(seen).toEqual(['a starts', 'a ends', 'b starts', 'b ends', 'c starts', 'c ends']);
  });

  it('gives the turn on after a work that failed', async () => {
    const queue = new TurnQueue(1_000);
    const failing = queue.run(() => Promise.reject(new Error('refused')));
    const next = queue.run(() => Promise.resolve('done'));

    await expect(failing).rejects.toThrow('refused');
    expect(await next).toBe('done');
  });

  it('refuses who waited too long, never runs their work, and serves who comes next', async () => {
    const queue = new TurnQueue(1_000);
    const first = deferred();
    const holding = queue.run(() => first.done);
    const late = jest.fn(() => Promise.resolve());
    const refused = expect(queue.run(late)).rejects.toBeInstanceOf(TurnTimeoutError);

    await jest.advanceTimersByTimeAsync(1_000);
    await refused;
    const next = queue.run(() => Promise.resolve('done'));
    first.finish();

    await holding;
    expect(await next).toBe('done');
    expect(late).not.toHaveBeenCalled();
  });

  it('counts only the wait: a work that has its turn may take longer', async () => {
    const queue = new TurnQueue(1_000);
    const first = deferred();
    const second = deferred();
    const holding = queue.run(() => first.done);
    const waited = queue.run(() => second.done.then(() => 'done'));

    await jest.advanceTimersByTimeAsync(900);
    first.finish();
    await holding;
    await jest.advanceTimersByTimeAsync(5_000);
    second.finish();

    expect(await waited).toBe('done');
    expect(jest.getTimerCount()).toBe(0);
  });
});
