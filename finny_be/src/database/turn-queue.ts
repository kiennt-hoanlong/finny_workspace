/** Nobody gave the turn on within the time to wait; the work was not run. */
export class TurnTimeoutError extends Error {
  constructor() {
    super('Waited too long for a turn');
  }
}

/**
 * Runs one work at a time in this process, in the order they came. Who waits holds nothing but a
 * place in memory, for `waitMs` at most; the time a work itself takes is for the work to limit.
 */
export class TurnQueue {
  private isTaken = false;
  private readonly waiting: (() => void)[] = [];

  constructor(private readonly waitMs: number) {}

  async run<T>(work: () => Promise<T>): Promise<T> {
    await this.takeTurn();
    try {
      return await work();
    } finally {
      this.giveTurnOn();
    }
  }

  private takeTurn(): Promise<void> {
    if (!this.isTaken) {
      this.isTaken = true;
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      const start = (): void => {
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(() => {
        this.waiting.splice(this.waiting.indexOf(start), 1);
        reject(new TurnTimeoutError());
      }, this.waitMs);
      this.waiting.push(start);
    });
  }

  /** The turn stays taken when somebody waits for it: nobody comes in between. */
  private giveTurnOn(): void {
    const next = this.waiting.shift();
    if (next) {
      next();
    } else {
      this.isTaken = false;
    }
  }
}
