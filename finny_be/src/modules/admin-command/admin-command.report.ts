import { EAdminCommandJob, TAdminCommandJob } from '../../common/rules/admin-command-job';

export interface IAdminCommandReport {
  lines: string[];
  /** 0 when all went through, 2 when it is done but something the runner has to act on is not. */
  exitCode: number;
}

export interface IAdminCommandOutcome {
  job: TAdminCommandJob;
  accountName: string;
  email: string;
  companyNames: string[];
  documentNo: string;
  /**
   * `false`: a new password is set but did not reach the mailbox, and exists nowhere else. `true`
   * too when the job sets none.
   */
  isMailed: boolean;
  /** Control notices to the directors that did not leave. */
  failedNotices: number;
  /** The same for the notices to anyone else. */
  failedOtherNotices: number;
}

const ACTION_NEEDED = 2;

/** The command stops and nothing was changed: one line for each reason, for whoever runs it. */
export class AdminCommandStop extends Error {
  constructor(readonly lines: string[]) {
    super(lines.join('\n'));
  }
}

const joinNames = (names: string[]): string => names.join(', ');

/** What the terminal shows (FIN-01 Bảng 3.4), word for word. */
export const ADMIN_COMMAND_TEXT = {
  /** 3a. */
  missing: (field: string) => `Thiếu ${field}. Hãy nhập đủ theo văn bản`,
  /** 3b. */
  runnerIsTarget:
    'Người chạy lệnh không được là người được giao trong văn bản. Hãy nhờ người khác trong đội phát triển chạy lệnh',
  signerIsTarget: 'Người ký văn bản không được là người được giao. Hãy nhờ Tổng giám đốc khác ký',
  /** 3c. */
  documentUsed: (documentNo: string) =>
    `Văn bản số ${documentNo} đã được dùng. Hãy kiểm tra lại văn bản`,
  /** 3d. */
  otherAdministrator: (companyCode: string) =>
    `Pháp nhân ${companyCode} vẫn còn quản trị viên đang hoạt động. Hãy nhờ quản trị viên đó làm trên màn hình`,
  /** 3f. */
  unknownCompany: (companyCode: string) =>
    `Pháp nhân ${companyCode} không có trong hệ thống. Hãy kiểm tra lại văn bản`,
  resigned: 'Người được giao đã nghỉ việc hoặc đã ghi ngày nghỉ việc. Hãy kiểm tra lại văn bản',
  locked: 'Tài khoản của người được giao đã bị khóa. Hãy kiểm tra lại văn bản',
  alreadyHolds: (companyNames: string[]) =>
    `Người được giao đã giữ vai trò này tại ${joinNames(companyNames)}. Hãy kiểm tra lại văn bản`,
  notRemovable: (roleName: string, accountName: string) =>
    `Không gỡ được vai trò ${roleName} của ${accountName} vì còn là người cuối cùng giữ vai trò này hoặc đang đứng tên kế toán trưởng. Hãy bổ sung văn bản`,
  /** 3e. */
  stillHolds: (accountName: string, roleNames: string[]) =>
    `${accountName} còn giữ vai trò ${joinNames(roleNames)}. Hãy bổ sung văn bản ghi các vai trò cần gỡ`,
  // Bảng 3.4 has no sentence for the cases below; the project owner chose these on 2026-12-25
  // (story US-15, questions 2 and 4).
  noAccount: (email: string) =>
    `Không có tài khoản nào dùng email ${email}. Hãy kiểm tra lại văn bản`,
  notLocked: 'Tài khoản của người được giao không bị khóa. Hãy kiểm tra lại văn bản',
  notAdministrator: (companyNames: string[]) =>
    `Người được giao không giữ vai trò Quản trị tại ${joinNames(companyNames)}. Hãy kiểm tra lại văn bản`,
  notMailed: (email: string) => `Chưa gửi được mật khẩu tạm tới ${email}`,
  // Like `notAdministrator`, for a role the document takes away.
  removalNotHeld: (roleName: string, companyName: string) =>
    `Người được giao không giữ vai trò ${roleName} tại ${companyName}. Hãy kiểm tra lại văn bản`,
} as const;

/** Step 6: what each job did, in the words of the specification. */
const DONE: Record<TAdminCommandJob, (outcome: IAdminCommandOutcome) => string> = {
  [EAdminCommandJob.Unlock]: ({ accountName, companyNames, isMailed }) =>
    `Đã mở khóa tài khoản của ${accountName} tại ${joinNames(companyNames)}${isMailed ? ' và gửi mật khẩu tạm mới' : ''}`,
  [EAdminCommandJob.ReissuePassword]: ({ accountName, companyNames }) =>
    `Đã cấp lại mật khẩu tạm cho ${accountName} tại ${joinNames(companyNames)}`,
  [EAdminCommandJob.GrantAdmin]: ({ accountName, companyNames }) =>
    `Đã giao quyền quản trị tại ${joinNames(companyNames)} cho ${accountName}`,
  [EAdminCommandJob.AssignCeo]: ({ accountName, companyNames }) =>
    `Đã gán vai trò Tổng giám đốc cho ${accountName} tại ${joinNames(companyNames)}`,
};

export const composeAdminCommandReport = (outcome: IAdminCommandOutcome): IAdminCommandReport => {
  const { job, documentNo, email, isMailed, failedNotices, failedOtherNotices } = outcome;
  const done = `${DONE[job](outcome)} theo văn bản số ${documentNo}`;
  const lines = [isMailed ? done : `${done}. ${ADMIN_COMMAND_TEXT.notMailed(email)}`];
  if (failedNotices > 0) {
    lines.push(
      `${failedNotices} control notice(s) to the general directors could NOT be mailed: tell them yourself.`,
    );
  }
  if (failedOtherNotices > 0) {
    lines.push(
      `${failedOtherNotices} other notice(s) could NOT be mailed: see notification_outbox.`,
    );
  }
  return { lines, exitCode: isMailed && lines.length === 1 ? 0 : ACTION_NEEDED };
};
