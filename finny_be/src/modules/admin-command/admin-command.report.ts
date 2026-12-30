export interface IAdminCommandReport {
  lines: string[];
  /** 0 when all went through, 2 when it is done but something the runner has to act on is not. */
  exitCode: number;
}

/** What a run that went through tells the terminal. */
export interface IAdminCommandOutcome {
  /** The sentence of Bảng 3.4 step 6 for the job, or the one chosen when its mail did not leave. */
  sentence: string;
  /** `false`: saved, but something the runner has to act on did not happen (a password unsent). */
  isComplete: boolean;
  failedNotices: number;
}

/** Who and what a finished job names in its sentence. */
export interface IJobSummary {
  accountName: string;
  email: string;
  companyNames: string[];
  documentNo: string;
}

const ACTION_NEEDED = 2;

/** The command stops and nothing was changed: one line for each reason, for whoever runs it. */
export class AdminCommandStop extends Error {
  constructor(readonly lines: string[]) {
    super(lines.join('\n'));
  }
}

const joinNames = (names: string[]): string => names.join(', ');

const unlocked = ({ accountName, companyNames, documentNo }: IJobSummary): string =>
  `Đã mở khóa tài khoản của ${accountName} tại ${joinNames(companyNames)} và gửi mật khẩu tạm mới theo văn bản số ${documentNo}`;

const reissued = ({ accountName, companyNames, documentNo }: IJobSummary): string =>
  `Đã cấp lại mật khẩu tạm cho ${accountName} tại ${joinNames(companyNames)} theo văn bản số ${documentNo}`;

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
  /** 3e, the director role: every role in the way, by its display name (US-18 questions 1, 2). */
  stillHolds: (accountName: string, roleNames: string[]) =>
    `${accountName} còn giữ vai trò ${joinNames(roleNames)}. Hãy bổ sung văn bản ghi các vai trò cần gỡ`,
  /** 3f. */
  unknownCompany: (companyCode: string) =>
    `Pháp nhân ${companyCode} không có trong hệ thống. Hãy kiểm tra lại văn bản`,
  locked: 'Tài khoản của người được giao đã bị khóa. Hãy kiểm tra lại văn bản',
  /** 3f: the companies where the role is held already (US-18 question 3). */
  alreadyHolds: (companyNames: string[]) =>
    `Người được giao đã giữ vai trò này tại ${joinNames(companyNames)}. Hãy kiểm tra lại văn bản`,
  resigned: 'Người được giao đã nghỉ việc hoặc đã ghi ngày nghỉ việc. Hãy kiểm tra lại văn bản',
  /** Step 6. */
  unlocked,
  reissued,
  ceoAssigned: ({
    accountName,
    companyNames,
    documentNo,
    roleName,
  }: IJobSummary & { roleName: string }) =>
    `Đã gán vai trò ${roleName} cho ${accountName} tại ${joinNames(companyNames)} theo văn bản số ${documentNo}`,
  // Bảng 3.4 has no sentence for the cases below; the project owner chose these on 2026-12-25
  // (story US-15, questions 2 and 4), and US-18 took them up on 2026-12-30 (questions 4 and 5).
  noAccount: (email: string) =>
    `Không có tài khoản nào dùng email ${email}. Hãy kiểm tra lại văn bản`,
  notLocked: 'Tài khoản của người được giao không bị khóa. Hãy kiểm tra lại văn bản',
  notAdministrator: (companyNames: string[]) =>
    `Người được giao không giữ vai trò Quản trị tại ${joinNames(companyNames)}. Hãy kiểm tra lại văn bản`,
  unlockedNotMailed: (job: IJobSummary) =>
    `Đã mở khóa tài khoản của ${job.accountName} tại ${joinNames(job.companyNames)} theo văn bản số ${job.documentNo}. Chưa gửi được mật khẩu tạm tới ${job.email}`,
  reissuedNotMailed: (job: IJobSummary) =>
    `${reissued(job)}. Chưa gửi được mật khẩu tạm tới ${job.email}`,
} as const;

export const composeAdminCommandReport = ({
  sentence,
  isComplete,
  failedNotices,
}: IAdminCommandOutcome): IAdminCommandReport => {
  const lines: string[] = [sentence];
  if (failedNotices > 0) {
    lines.push(
      `${failedNotices} control notice(s) to the general directors could NOT be mailed: tell them yourself.`,
    );
  }
  return { lines, exitCode: isComplete && failedNotices === 0 ? 0 : ACTION_NEEDED };
};
