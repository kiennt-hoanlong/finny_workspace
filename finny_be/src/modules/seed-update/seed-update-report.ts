import { ISeedUpdateOutcome, ISeedUpdateStepOutcome } from './seed-update.service';

export interface ISeedUpdateReport {
  /** For whoever runs the command, who did not write it. The last line sums the run up. */
  lines: string[];
  /** 0, or 1 when a step failed or was blocked. */
  exitCode: number;
}

type TRows = 'changed' | 'kept' | 'upToDate' | 'missing' | 'pending';

const composeStepLines = (
  {
    status,
    changed,
    kept,
    upToDate,
    missing,
    pending,
    notes,
    blocked,
    error,
  }: ISeedUpdateStepOutcome,
  isWriting: boolean,
): string[] => {
  if (status === 'NOT_RUN') {
    return ['  Chưa chạy, vì bước trước bị lỗi.'];
  }
  if (status === 'FAILED') {
    return [`  LỖI: bước này dừng giữa chừng và không ghi gì. Chi tiết: ${error ?? ''}`];
  }
  return [
    ...blocked.map((reason) => `  Dừng: ${reason}`),
    ...changed.map((row) => `  ${isWriting ? 'Đã đổi' : 'Sẽ đổi'}: ${row}`),
    ...kept.map((row) => `  Giữ nguyên: ${row}`),
    ...upToDate.map((row) => `  Đã đúng: ${row}`),
    ...missing.map((row) => `  Không tìm thấy: ${row}`),
    ...[...pending, ...notes].map((note) => `  Lưu ý: ${note}`),
  ];
};

const namesOf = (
  steps: readonly ISeedUpdateStepOutcome[],
  wanted: ISeedUpdateStepOutcome['status'],
): string =>
  steps
    .filter(({ status }) => status === wanted)
    .map(({ name }) => name)
    .join(', ');

const composeFailureSummary = (steps: readonly ISeedUpdateStepOutcome[]): string => {
  const namesOrNone = (wanted: ISeedUpdateStepOutcome['status']): string =>
    namesOf(steps, wanted) || 'không có';
  const blocked = namesOf(steps, 'BLOCKED');
  return [
    'TỔNG KẾT: DỪNG VÌ LỖI.',
    `Bước đã xong: ${namesOrNone('DONE')}.`,
    ...(blocked === '' ? [] : [`Bước bị dừng, không ghi gì: ${blocked}.`]),
    `Bước lỗi, không ghi gì: ${namesOrNone('FAILED')}.`,
    `Bước chưa chạy: ${namesOrNone('NOT_RUN')}.`,
    'Sửa lỗi rồi chạy lại đúng lệnh vừa chạy: bước đã xong không bị đổi lần nữa.',
  ].join(' ');
};

const CHECK_NOTHING_LEFT = 'Kiểm lại: chạy thử lần nữa, phải báo không còn gì để đổi.';
/** With rows that wait or a step blocked, the next look cannot say that nothing is left. */
const CHECK_WITH_REST = 'Kiểm lại: chạy thử lần nữa, phải không còn dòng Sẽ đổi.';
const HOW_TO_WRITE =
  'Chưa ghi gì. Muốn ghi: chạy lại lệnh này, thêm --apply --run-by "<họ tên người chạy>".';

const composeSummary = (steps: readonly ISeedUpdateStepOutcome[], isWriting: boolean): string => {
  const count = (rows: TRows): number => steps.reduce((sum, step) => sum + step[rows].length, 0);
  const blocked = namesOf(steps, 'BLOCKED');
  const hasRest = count('pending') > 0 || blocked !== '';
  const others = [
    `${count('kept')} dòng người dùng đã sửa`,
    `${count('upToDate')} dòng đã đúng`,
    `${count('missing')} dòng không tìm thấy`,
    `${count('pending')} dòng chưa đổi được.`,
  ].join(', ');
  const rest = [
    ...(count('pending') > 0
      ? ['Lý do của dòng chưa đổi được ghi ở nhãn Lưu ý: xử lý xong rồi chạy lại lệnh này.']
      : []),
    ...(blocked === ''
      ? []
      : [
          `CÓ BƯỚC BỊ DỪNG, không ghi gì: ${blocked}. Xử lý xong lý do ghi ở dòng Dừng rồi chạy lại lệnh này.`,
        ]),
  ];
  if (count('changed') === 0) {
    const nothing = hasRest
      ? 'lần này không đổi dòng nào, nhưng vẫn còn việc chưa xong'
      : 'không còn gì để đổi';
    return [`TỔNG KẾT: ${nothing}. Giữ nguyên ${others}`, ...rest].join(' ');
  }
  const check = hasRest ? CHECK_WITH_REST : CHECK_NOTHING_LEFT;
  return [
    `TỔNG KẾT: ${isWriting ? 'đã đổi' : 'sẽ đổi'} ${count('changed')} dòng, giữ nguyên ${others}`,
    isWriting ? check : HOW_TO_WRITE,
    ...rest,
  ].join(' ');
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
    exitCode: hasFailed || steps.some(({ status }) => status === 'BLOCKED') ? 1 : 0,
  };
};
