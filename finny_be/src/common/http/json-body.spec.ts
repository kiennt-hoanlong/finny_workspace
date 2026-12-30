import {
  isEntryImportWrite,
  isJournalEntryWrite,
  isMisaClosing,
  isPartnerImportUpload,
  isSampleEntryWrite,
} from './json-body';

describe('the large JSON bodies', () => {
  it.each([
    ['POST', '/api/v1/journal-entries', true],
    ['POST', '/api/v1/journal-entries/validate', true],
    ['PUT', '/api/v1/journal-entries/3f0c?x=1', true],
    ['POST', '/api/v1/journal-entries/3f0c/amend', true],
    ['POST', '/api/v1/journal-entries-other', false],
    ['POST', '/api/v1/cash-flow-lines/bulk-assign', false],
    ['POST', '/api/v1/partners?next=/api/v1/journal-entries', false],
  ])('%s %s carries the lines of an entry: %s', (method, url, expected) => {
    expect(isJournalEntryWrite({ method, url })).toBe(expected);
  });

  it.each([
    ['POST', '/api/v1/sample-entries', true],
    ['PATCH', '/api/v1/sample-entries/3f0c?x=1', true],
    ['POST', '/api/v1/sample-entries-other', false],
    ['POST', '/api/v1/accounts?next=/api/v1/sample-entries', false],
  ])('%s %s carries the lines of a sample entry: %s', (method, url, expected) => {
    expect(isSampleEntryWrite({ method, url })).toBe(expected);
  });

  it.each([
    ['POST', '/api/v1/misa-closings', true],
    ['POST', '/api/v1/misa-exports', false],
    ['POST', '/api/v1/accounts?next=/api/v1/misa-closings', false],
  ])('%s %s carries the entries of a period to close: %s', (method, url, expected) => {
    expect(isMisaClosing({ method, url })).toBe(expected);
  });

  it.each([
    ['POST', '/api/v1/entry-imports', true],
    ['POST', '/api/v1/entry-imports/checks/3f0c/review', true],
    ['POST', '/api/v1/entry-imports-other', false],
    ['POST', '/api/v1/accounts?next=/api/v1/entry-imports', false],
  ])('%s %s carries the choices of a check: %s', (method, url, expected) => {
    expect(isEntryImportWrite({ method, url })).toBe(expected);
  });

  it('knows the upload of a partner import by its method and path, whatever the query', () => {
    expect(isPartnerImportUpload({ method: 'POST', url: '/api/v1/partner-imports' })).toBe(true);
    expect(isPartnerImportUpload({ method: 'POST', url: '/api/v1/partner-imports?x=1' })).toBe(
      true,
    );
    expect(isPartnerImportUpload({ method: 'GET', url: '/api/v1/partner-imports' })).toBe(false);
    expect(isPartnerImportUpload({ method: 'POST', url: '/api/v1/files' })).toBe(false);
  });
});
