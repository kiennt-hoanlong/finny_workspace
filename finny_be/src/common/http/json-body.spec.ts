import { isPartnerImportUpload } from './json-body';

describe('the large JSON bodies', () => {
  it('knows the upload of a partner import by its method and path, whatever the query', () => {
    expect(isPartnerImportUpload({ method: 'POST', url: '/api/v1/partner-imports' })).toBe(true);
    expect(isPartnerImportUpload({ method: 'POST', url: '/api/v1/partner-imports?x=1' })).toBe(
      true,
    );
    expect(isPartnerImportUpload({ method: 'GET', url: '/api/v1/partner-imports' })).toBe(false);
    expect(isPartnerImportUpload({ method: 'POST', url: '/api/v1/files' })).toBe(false);
  });
});
