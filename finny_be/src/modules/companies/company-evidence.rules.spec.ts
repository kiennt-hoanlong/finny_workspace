import { EApiErrorCode } from '@finny/shared';
import { checkEvidenceMarked } from './company-evidence.rules';

describe('checkEvidenceMarked (Bảng 4.6 row 6a)', () => {
  it('refuses a file without the mark, and takes the mark without a file', () => {
    expect(checkEvidenceMarked({ isDualRoleAllowed: false, evidenceFileId: 'f-1' })).toEqual([
      expect.objectContaining({
        field: 'evidenceFileId',
        code: EApiErrorCode.DualRoleEvidenceInvalid,
      }),
    ]);
    expect(checkEvidenceMarked({ isDualRoleAllowed: true })).toEqual([]);
    expect(checkEvidenceMarked({ isDualRoleAllowed: true, evidenceFileId: 'f-1' })).toEqual([]);
  });
});
