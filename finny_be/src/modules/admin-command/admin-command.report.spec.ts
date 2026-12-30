import { TAdminCommandJob } from '../../common/rules/admin-command-job';
import {
  AdminCommandStop,
  composeAdminCommandReport,
  IAdminCommandOutcome,
} from './admin-command.report';

const DONE: IAdminCommandOutcome = {
  job: 'unlock',
  accountName: 'Trưởng bộ phận QC',
  email: 'qc@mindra.vn',
  companyNames: ['Mindra'],
  documentNo: '12/2027',
  isMailed: true,
  failedNotices: 0,
  failedOtherNotices: 0,
};

describe('what the administration command prints', () => {
  it('words a finished unlock as Bảng 3.4 step 6 does', () => {
    expect(composeAdminCommandReport(DONE)).toEqual({
      lines: [
        'Đã mở khóa tài khoản của Trưởng bộ phận QC tại Mindra và gửi mật khẩu tạm mới theo văn bản số 12/2027',
      ],
      exitCode: 0,
    });
  });

  it('lists several companies (H05)', () => {
    expect(
      composeAdminCommandReport({ ...DONE, companyNames: ['Hoàn Long', 'Mindra'] }).lines[0],
    ).toContain('tại Hoàn Long, Mindra và gửi');
  });

  it('says instead that the temporary password did not leave (E08)', () => {
    expect(composeAdminCommandReport({ ...DONE, isMailed: false })).toEqual({
      lines: [
        'Đã mở khóa tài khoản của Trưởng bộ phận QC tại Mindra theo văn bản số 12/2027. Chưa gửi được mật khẩu tạm tới qc@mindra.vn',
      ],
      exitCode: 2,
    });
  });

  it('adds how many control notices did not leave (E09)', () => {
    const { lines, exitCode } = composeAdminCommandReport({ ...DONE, failedNotices: 2 });

    expect(exitCode).toBe(2);
    expect(lines[1]).toContain('2 control notice(s)');
  });

  it.each<[TAdminCommandJob, string]>([
    [
      'reissue-password',
      'Đã cấp lại mật khẩu tạm cho Trưởng bộ phận QC tại Hoàn Long, Mindra theo văn bản số 12/2027',
    ],
    [
      'grant-admin',
      'Đã giao quyền quản trị tại Hoàn Long, Mindra cho Trưởng bộ phận QC theo văn bản số 12/2027',
    ],
    [
      'assign-ceo',
      'Đã gán vai trò Tổng giám đốc cho Trưởng bộ phận QC tại Hoàn Long, Mindra theo văn bản số 12/2027',
    ],
  ])('words a finished %s as step 6 does, and a password that did not leave', (job, sentence) => {
    const outcome = { ...DONE, job, companyNames: ['Hoàn Long', 'Mindra'] };

    expect(composeAdminCommandReport(outcome)).toEqual({ lines: [sentence], exitCode: 0 });
    expect(composeAdminCommandReport({ ...outcome, isMailed: false })).toEqual({
      lines: [`${sentence}. Chưa gửi được mật khẩu tạm tới qc@mindra.vn`],
      exitCode: 2,
    });
  });

  it('tells a notice to anyone else from those to the directors', () => {
    const { lines, exitCode } = composeAdminCommandReport({ ...DONE, failedOtherNotices: 1 });

    expect(exitCode).toBe(2);
    expect(lines[1]).toContain('1 other notice(s)');
  });

  it('gives a stop one line for each reason', () => {
    expect(new AdminCommandStop(['a', 'b']).message).toBe('a\nb');
  });
});
