import { ISeedUpdateOutcome, ISeedUpdateStepOutcome } from './seed-update.service';

export interface ISeedUpdateReport {
  /** For whoever runs the command, who did not write it. The last line sums the run up. */
  lines: string[];
  /** 0, or 1 when a step failed. */
  exitCode: number;
}

type TRows = 'changed' | 'kept' | 'upToDate' | 'missing';

const composeStepLines = (
  { status, changed, kept, upToDate, missing, error }: ISeedUpdateStepOutcome,
  isWriting: boolean,
): string[] => {
  if (status === 'NOT_RUN') {
    return ['  Chưa chạy, vì bước trước bị lỗi.'];
  }
  if (status === 'FAILED') {
    return [`  LỖI: bước này dừng giữa chừng và không ghi gì. Chi tiết: ${error ?? ''}`];
  }
  return [
    ...changed.map((row) => `  ${isWriting ? 'Đã đổi' : 'Sẽ đổi'}: ${row}`),
    ...kept.map((row) => `  Giữ nguyên: ${row}`),
    ...upToDate.map((row) => `  Đã đúng: ${row}`),
    ...missing.map((row) => `  Không tìm thấy: ${row}`),
  ];
};

const composeFailureSummary = (steps: readonly ISeedUpdateStepOutcome[]): string => {
  const namesOf = (wanted: ISeedUpdateStepOutcome['status']): string =>
    steps
      .filter(({ status }) => status === wanted)
      .map(({ name }) => name)
      .join(', ') || 'không có';
  return [
    'TỔNG KẾT: DỪNG VÌ LỖI.',
    `Bước đã xong: ${namesOf('DONE')}.`,
    `Bước lỗi, không ghi gì: ${namesOf('FAILED')}.`,
    `Bước chưa chạy: ${namesOf('NOT_RUN')}.`,
    'Sửa lỗi rồi chạy lại đúng lệnh vừa chạy: bước đã xong không bị đổi lần nữa.',
  ].join(' ');
};

const composeSummary = (steps: readonly ISeedUpdateStepOutcome[], isWriting: boolean): string => {
  const count = (rows: TRows): number => steps.reduce((sum, step) => sum + step[rows].length, 0);
  const others = `${count('kept')} dòng người dùng đã sửa, ${count('upToDate')} dòng đã đúng, ${count('missing')} dòng không tìm thấy.`;
  if (count('changed') === 0) {
    return `TỔNG KẾT: không còn gì để đổi. Giữ nguyên ${others}`;
  }
  return isWriting
    ? `TỔNG KẾT: đã đổi ${count('changed')} dòng, giữ nguyên ${others} Kiểm lại: chạy thử lần nữa, phải báo không còn gì để đổi.`
    : `TỔNG KẾT: sẽ đổi ${count('changed')} dòng, giữ nguyên ${others} Chưa ghi gì. Muốn ghi: chạy lại lệnh này, thêm --apply --run-by "<họ tên người chạy>".`;
};

/** What the command prints. */
export const composeSeedUpdateReport = ({
  runBy,
  steps,
}: ISeedUpdateOutcome): ISeedUpdateReport => {
  const isWriting = runBy !== null;
  const hasFailed = steps.some(({ status }) => status === 'FAILED');
  return {
    lines: [
      isWriting
        ? `GHI VÀO DATABASE. Người chạy: ${runBy}.`
        : 'CHẠY THỬ: chỉ xem, không ghi gì vào database.',
      ...steps.flatMap((step, index) => [
        '',
        `Bước ${index + 1}/${steps.length}: ${step.name}. ${step.title}`,
        ...composeStepLines(step, isWriting),
      ]),
      '',
      hasFailed ? composeFailureSummary(steps) : composeSummary(steps, isWriting),
    ],
    exitCode: hasFailed ? 1 : 0,
  };
};
