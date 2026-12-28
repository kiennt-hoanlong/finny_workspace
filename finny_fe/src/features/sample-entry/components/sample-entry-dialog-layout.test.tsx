import { readFileSync } from 'node:fs';
import path from 'node:path';

import { screen } from '@testing-library/react';

import { makeSampleEntry, renderWithProviders, stubModalDialogs } from '@/test-utils';

import { useSampleEntryForm, useSampleEntryLines } from '../use-sample-entry-form';
import { SampleEntryDetailDialog } from './sample-entry-detail-dialog';
import { SampleEntryLinesEditor } from './sample-entry-lines-editor';
import styles from './sample-entry.module.css';

const ENTRY = makeSampleEntry();

const LinesOfEntry = () => {
  const form = useSampleEntryForm(ENTRY, '');
  const lineArray = useSampleEntryLines(form);
  return (
    <SampleEntryLinesEditor
      accounts={[]}
      form={form}
      lineArray={lineArray}
      saveError={null}
      sent={null}
    />
  );
};

/** The declarations of `.name`: jsdom lays nothing out and reads no CSS. */
const ruleOf = (name: string): string => {
  const css = readFileSync(path.join(import.meta.dirname, 'sample-entry.module.css'), 'utf8');
  return new RegExp(`^\\.${name}\\s*\\{([^}]*)\\}`, 'm').exec(css)?.[1] ?? '';
};

describe('the layout of the sample entry dialogs (4.11)', () => {
  beforeEach(stubModalDialogs);

  it('widens the dialog past the limit of the shared one', () => {
    expect(ruleOf('dialog')).toMatch(/max-width:\s*56rem/);
  });

  it('scrolls the lines sideways, at their full height in a dialog taller than the window', () => {
    expect(ruleOf('linesScroll')).toMatch(/overflow-x:\s*auto/);
    expect(ruleOf('linesScroll')).toMatch(/flex-shrink:\s*0/);
  });

  it('scrolls the lines of the form sideways on their own', async () => {
    renderWithProviders(<LinesOfEntry />);

    const table = await screen.findByRole('table');
    expect(table.closest(`.${styles.linesScroll}`)).not.toBeNull();
  });

  it('scrolls the lines of the detail sideways on their own', async () => {
    renderWithProviders(
      <SampleEntryDetailDialog actions={[]} entry={ENTRY} onAction={vi.fn()} onClose={vi.fn()} />,
    );

    const table = await screen.findByRole('table');
    expect(table.closest(`.${styles.linesScroll}`)).not.toBeNull();
  });
});
