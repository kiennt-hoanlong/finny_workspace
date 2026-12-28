import { AdminCommandStop, composeUnlockReport } from './admin-command.report';

const DONE = {
  accountName: 'Trưởng bộ phận QC',
  email: 'qc@mindra.vn',
  companyNames: ['Mindra'],
  documentNo: '12/2027',
  isMailed: true,
  failedNotices: 0,
};

describe('what the administration command prints', () => {
  it('words a finished unlock as Bảng 3.4 step 6 does', () => {
    expect(composeUnlockReport(DONE)).toEqual({
      lines: [
        'Đã mở khóa tài khoản của Trưởng bộ phận QC tại Mindra và gửi mật khẩu tạm mới theo văn bản số 12/2027',
      ],
      exitCode: 0,
    });
  });

  it('lists several companies (H05)', () => {
    expect(
      composeUnlockReport({ ...DONE, companyNames: ['Hoàn Long', 'Mindra'] }).lines[0],
    ).toContain('tại Hoàn Long, Mindra và gửi');
  });

  it('says instead that the temporary password did not leave (E08)', () => {
    expect(composeUnlockReport({ ...DONE, isMailed: false })).toEqual({
      lines: [
        'Đã mở khóa tài khoản của Trưởng bộ phận QC tại Mindra theo văn bản số 12/2027. Chưa gửi được mật khẩu tạm tới qc@mindra.vn',
      ],
      exitCode: 2,
    });
  });

  it('adds how many control notices did not leave (E09)', () => {
    const { lines, exitCode } = composeUnlockReport({ ...DONE, failedNotices: 2 });

    expect(exitCode).toBe(2);
    expect(lines[1]).toContain('2 control notice(s)');
  });

  it('gives a stop one line for each reason', () => {
    expect(new AdminCommandStop(['a', 'b']).message).toBe('a\nb');
  });
});
