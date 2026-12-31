import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * FIN-01 mục 6 dòng 1: every hour and day on screen is of Vietnam. What reads the clock of the
 * computer is kept to the files below; the rest goes through `src/lib/format-time.ts`.
 */
const MAY_NAME_A_ZONE: Record<string, string> = {
  'lib/format-time.ts': 'the time of Vietnam',
  'mindra-ui/utils/date-format.ts': 'the day of Vietnam',
  'mindra-ui/components/calendar/calendar.tsx': 'the name of a day, read and written in UTC',
};

/** Formats a moment, or reads a part of it, in some time zone. */
const READS_A_ZONE =
  /Intl\.DateTimeFormat|\.toLocale(?:Date|Time)String\(|\.toLocaleString\(|new Date\(\)\.toISOString\(\)\.|\.get(?:FullYear|Month|Date|Day|Hours|Minutes|Seconds)\(|new Date\(\s*\w+\s*,/;

const listFiles = (): string[] =>
  readdirSync(import.meta.dirname, { recursive: true, encoding: 'utf8' })
    .map((name) => name.split(path.sep).join('/'))
    .filter(
      (name) =>
        /\.tsx?$/.test(name) &&
        !/\.test\.tsx?$/.test(name) &&
        !/^(?:test-utils|mindra-ui\/(?:playground|scripts|figma|testing))\//.test(name),
    );

describe('the time zone of what is shown (TASK-1573)', () => {
  it('is named in one place, and never that of the computer', () => {
    const readers = listFiles().filter((name) =>
      READS_A_ZONE.test(readFileSync(path.join(import.meta.dirname, name), 'utf8')),
    );
    expect(readers.sort()).toEqual(Object.keys(MAY_NAME_A_ZONE).sort());
  });
});
