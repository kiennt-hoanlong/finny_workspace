import { parseArgs } from 'node:util';

export const SEED_UPDATE_USAGE = `Cách dùng:
  node dist/seed-update.js                                  chạy thử: chỉ xem, không ghi gì
  node dist/seed-update.js --apply --run-by "<họ tên>"      ghi vào database, nhật ký ghi người chạy`;

/** The command was typed wrong: nothing ran. The message ends with how to run it. */
export class SeedUpdateUsageError extends Error {
  constructor(problem: string) {
    super(`${problem} Chưa ghi gì vào database.\n\n${SEED_UPDATE_USAGE}`);
  }
}

export interface ISeedUpdateOptions {
  /** Who runs the command and lets it write; `null`: it only looks. */
  runBy: string | null;
}

const readOptions = (args: readonly string[]) => {
  try {
    return parseArgs({
      args: [...args],
      options: { apply: { type: 'boolean', default: false }, 'run-by': { type: 'string' } },
    }).values;
  } catch {
    throw new SeedUpdateUsageError(`Lệnh không hiểu tham số: ${args.join(' ')}.`);
  }
};

/** Writing is asked for with `--apply`, and only by someone who gives their name (as `setup.js`). */
export const parseSeedUpdateArgs = (args: readonly string[]): ISeedUpdateOptions => {
  const { apply, 'run-by': runBy = '' } = readOptions(args);
  if (!apply) {
    return { runBy: null };
  }
  if (runBy.trim() === '') {
    throw new SeedUpdateUsageError('Thiếu họ tên người chạy (--run-by) khi dùng --apply.');
  }
  return { runBy: runBy.trim() };
};
