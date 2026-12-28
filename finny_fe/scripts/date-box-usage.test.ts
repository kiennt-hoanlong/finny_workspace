// @vitest-environment node
import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';

const SRC = path.resolve(import.meta.dirname, '../src');

/**
 * Every place of the app with a date box, each checked for a text that is no real day
 * (MSG-CHUNG-16, FIN-02 US-02). A box reports such a text as typed: a form refuses it with `dayBoxSchema`
 * or `dayTextSchema` and names the box under it, whatever compares, computes or asks the server by
 * the day reads it with `readIsoDate`, a filter uses `DateRange` or `DayFilterField`. Do that, with
 * its test, before adding a place here.
 */
const FORM_BOXES = [
  'features/accounting-policy/components/regulation-form-dialog.tsx',
  'features/employee/components/employee-date-field.tsx',
  'features/employee/components/rehire-dialog.tsx',
  'features/employee/components/resignation-dialog.tsx',
  'features/fiscal-year/components/fiscal-year-date-field.tsx',
  'features/journal-amend/components/reversal/reversal-fields-card.tsx',
  'features/journal/components/entry-form/detail-panel.tsx',
  'features/journal/components/entry-form/general-info-card.tsx',
  'features/journal/components/entry-form/line-cells.tsx',
  'features/journal/components/entry-form/reversal-draft-fields.tsx',
  'features/ledger/components/ledger-day-fields.tsx',
  'features/numbering-rule/components/numbering-date-field.tsx',
  'features/project/components/project-open-fields.tsx',
  // Reads the text of the box itself and tells it under the box (TASK-1358).
  'features/record-history/components/history-day-field.tsx',
];

const filesWith = (tag: RegExp): string[] =>
  globSync('**/*.tsx', { cwd: SRC })
    .filter((file) => !file.startsWith('mindra-ui') && !file.endsWith('.test.tsx'))
    .filter((file) => tag.test(readFileSync(path.join(SRC, file), 'utf8')))
    .sort();

describe('the date boxes of the app (FIN-02 US-02)', () => {
  it('are all in a form that refuses a text that is no real day', () => {
    expect(filesWith(/<DateInput\b/)).toEqual(FORM_BOXES);
  });

  it('are never the date field of the browser, which reports such a text as empty', () => {
    expect(filesWith(/type="(date|month|datetime-local)"/)).toEqual([]);
  });
});
