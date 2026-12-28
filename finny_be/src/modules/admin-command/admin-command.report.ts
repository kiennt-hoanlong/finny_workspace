export interface IAdminCommandReport {
  lines: string[];
  /** 0 when all went through, 2 when it is done but something the runner has to act on is not. */
  exitCode: number;
}

export interface IUnlockOutcome {
  accountName: string;
  email: string;
  companyNames: string[];
  documentNo: string;
  /** `false`: the new password is set but did not reach the mailbox, and exists nowhere else. */
  isMailed: boolean;
  failedNotices: number;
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
  /** Step 6. */
  unlocked: ({ accountName, companyNames, documentNo }: IUnlockOutcome) =>
    `Đã mở khóa tài khoản của ${accountName} tại ${joinNames(companyNames)} và gửi mật khẩu tạm mới theo văn bản số ${documentNo}`,
  // Bảng 3.4 has no sentence for the cases below; the project owner chose these on 2026-12-25
  // (story US-15, questions 2 and 4).
  noAccount: (email: string) =>
    `Không có tài khoản nào dùng email ${email}. Hãy kiểm tra lại văn bản`,
  notLocked: 'Tài khoản của người được giao không bị khóa. Hãy kiểm tra lại văn bản',
  notAdministrator: (companyNames: string[]) =>
    `Người được giao không giữ vai trò Quản trị tại ${joinNames(companyNames)}. Hãy kiểm tra lại văn bản`,
  unlockedNotMailed: ({ accountName, companyNames, documentNo, email }: IUnlockOutcome) =>
    `Đã mở khóa tài khoản của ${accountName} tại ${joinNames(companyNames)} theo văn bản số ${documentNo}. Chưa gửi được mật khẩu tạm tới ${email}`,
} as const;

export const composeUnlockReport = (outcome: IUnlockOutcome): IAdminCommandReport => {
  const { isMailed, failedNotices } = outcome;
  const lines: string[] = [
    isMailed ? ADMIN_COMMAND_TEXT.unlocked(outcome) : ADMIN_COMMAND_TEXT.unlockedNotMailed(outcome),
  ];
  if (failedNotices > 0) {
    lines.push(
      `${failedNotices} control notice(s) to the general directors could NOT be mailed: tell them yourself.`,
    );
  }
  return { lines, exitCode: isMailed && failedNotices === 0 ? 0 : ACTION_NEEDED };
};
