import {
  ADMIN_COMMAND_TEXT,
  AdminCommandStop,
  composeAdminCommandReport,
} from './admin-command.report';

const JOB = {
  accountName: 'Trưởng bộ phận QC',
  email: 'qc@mindra.vn',
  companyNames: ['Mindra'],
  documentNo: '12/2027',
};
const UNLOCKED =
  'Đã mở khóa tài khoản của Trưởng bộ phận QC tại Mindra và gửi mật khẩu tạm mới theo văn bản số 12/2027';
const DONE = { sentence: UNLOCKED, isComplete: true, failedNotices: 0 };

describe('what the administration command prints', () => {
  describe('the sentence of Bảng 3.4 step 6, job by job', () => {
    it('words an unlock, and lists several companies (H05)', () => {
      expect(ADMIN_COMMAND_TEXT.unlocked(JOB)).toBe(UNLOCKED);
      expect(
        ADMIN_COMMAND_TEXT.unlocked({ ...JOB, companyNames: ['Hoàn Long', 'Mindra'] }),
      ).toContain('tại Hoàn Long, Mindra và gửi');
    });

    it('says when the temporary password of an unlock did not leave (E08)', () => {
      expect(ADMIN_COMMAND_TEXT.unlockedNotMailed(JOB)).toBe(
        'Đã mở khóa tài khoản của Trưởng bộ phận QC tại Mindra theo văn bản số 12/2027. Chưa gửi được mật khẩu tạm tới qc@mindra.vn',
      );
    });

    it('words a reissued temporary password, and the one that did not leave (US-18 H08, E04)', () => {
      expect(ADMIN_COMMAND_TEXT.reissued(JOB)).toBe(
        'Đã cấp lại mật khẩu tạm cho Trưởng bộ phận QC tại Mindra theo văn bản số 12/2027',
      );
      expect(ADMIN_COMMAND_TEXT.reissuedNotMailed(JOB)).toBe(
        'Đã cấp lại mật khẩu tạm cho Trưởng bộ phận QC tại Mindra theo văn bản số 12/2027. Chưa gửi được mật khẩu tạm tới qc@mindra.vn',
      );
    });

    it('words the director role given, under its display name (US-18 H01, H04, H07)', () => {
      const given = {
        ...JOB,
        accountName: 'Trưởng bộ phận chiến lược',
        companyNames: ['Hoàn Long', 'Mindra'],
      };

      expect(ADMIN_COMMAND_TEXT.ceoAssigned({ ...given, roleName: 'Tổng giám đốc' })).toBe(
        'Đã gán vai trò Tổng giám đốc cho Trưởng bộ phận chiến lược tại Hoàn Long, Mindra theo văn bản số 12/2027',
      );
      expect(
        ADMIN_COMMAND_TEXT.ceoAssigned({ ...given, roleName: 'Giám đốc điều hành' }),
      ).toContain('Đã gán vai trò Giám đốc điều hành cho');
    });
  });

  it('prints the sentence of a job that went through, exit code 0', () => {
    expect(composeAdminCommandReport(DONE)).toEqual({ lines: [UNLOCKED], exitCode: 0 });
  });

  it('answers 2 to a job saved without its temporary password (E08)', () => {
    expect(composeAdminCommandReport({ ...DONE, isComplete: false })).toEqual({
      lines: [UNLOCKED],
      exitCode: 2,
    });
  });

  it('adds how many control notices did not leave (E09)', () => {
    const { lines, exitCode } = composeAdminCommandReport({ ...DONE, failedNotices: 2 });

    expect(exitCode).toBe(2);
    expect(lines[1]).toContain('2 control notice(s)');
  });

  it('gives a stop one line for each reason', () => {
    expect(new AdminCommandStop(['a', 'b']).message).toBe('a\nb');
  });
});
