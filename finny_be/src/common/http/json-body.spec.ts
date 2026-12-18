import { FISCAL_YEAR_FILE_MAX_BYTES } from '@finny/shared';
import {
  FISCAL_YEAR_UPLOAD_MAX_BODY_BYTES,
  isFiscalYearFileUpload,
  isPartnerImportUpload,
} from './json-body';

describe('the large JSON bodies', () => {
  it('knows the upload of a fiscal year file by its method and path, whatever the query', () => {
    expect(isFiscalYearFileUpload({ method: 'POST', url: '/api/v1/fiscal-years/files' })).toBe(
      true,
    );
    expect(isFiscalYearFileUpload({ method: 'POST', url: '/api/v1/fiscal-years/files?x=1' })).toBe(
      true,
    );
    expect(isFiscalYearFileUpload({ method: 'POST', url: '/api/v1/fiscal-years' })).toBe(false);
    expect(isFiscalYearFileUpload({ method: 'PATCH', url: '/api/v1/fiscal-years/files' })).toBe(
      false,
    );
    expect(isPartnerImportUpload({ method: 'POST', url: '/api/v1/fiscal-years/files' })).toBe(
      false,
    );
  });

  it('R10: lets a file one byte over 20 MB through as base64, for the route to refuse it', () => {
    const base64Length = Math.ceil((FISCAL_YEAR_FILE_MAX_BYTES + 1) / 3) * 4;

    expect(FISCAL_YEAR_UPLOAD_MAX_BODY_BYTES).toBeGreaterThan(base64Length + 1024);
  });
});
