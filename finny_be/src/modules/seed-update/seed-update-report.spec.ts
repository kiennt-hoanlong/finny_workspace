import { composeSeedUpdateReport } from './seed-update-report';
import { ISeedUpdateOutcome, ISeedUpdateStepOutcome } from './seed-update.service';

const step = (over: Partial<ISeedUpdateStepOutcome> = {}): ISeedUpdateStepOutcome => ({
  name: 'pct-custom-form',
  title: 'Phiếu chuyển tiền là mẫu tự thiết kế',
  status: 'DONE',
  changed: [],
  kept: [],
  upToDate: [],
  missing: [],
  error: null,
  ...over,
});
const CHANGE = 'Loại chứng từ PCT, ô Mẫu tự thiết kế: Không -> Có';
const report = (over: Partial<ISeedUpdateOutcome>) =>
  composeSeedUpdateReport({ runBy: null, steps: [step()], ...over });

describe('composeSeedUpdateReport', () => {
  it('E90 a look says what would change, that nothing is written, and how to write it', () => {
    const { lines, exitCode } = report({ steps: [step({ changed: [CHANGE] })] });

    expect(lines[0]).toBe('CHẠY THỬ: chỉ xem, không ghi gì vào database.');
    expect(lines).toContain('Bước 1/1: pct-custom-form. Phiếu chuyển tiền là mẫu tự thiết kế');
    expect(lines).toContain(`  Sẽ đổi: ${CHANGE}`);
    expect(lines.at(-1)).toBe(
      'TỔNG KẾT: sẽ đổi 1 dòng, giữ nguyên 0 dòng người dùng đã sửa, 0 dòng đã đúng, 0 dòng không tìm thấy. Chưa ghi gì. Muốn ghi: chạy lại lệnh này, thêm --apply --run-by "<họ tên người chạy>".',
    );
    expect(exitCode).toBe(0);
  });

  it('E92 a write names who ran it and what it changed', () => {
    const { lines, exitCode } = report({
      runBy: 'Nguyễn Văn A',
      steps: [step({ changed: [CHANGE] })],
    });

    expect(lines[0]).toBe('GHI VÀO DATABASE. Người chạy: Nguyễn Văn A.');
    expect(lines).toContain(`  Đã đổi: ${CHANGE}`);
    expect(lines.at(-1)).toBe(
      'TỔNG KẾT: đã đổi 1 dòng, giữ nguyên 0 dòng người dùng đã sửa, 0 dòng đã đúng, 0 dòng không tìm thấy. Kiểm lại: chạy thử lần nữa, phải báo không còn gì để đổi.',
    );
    expect(exitCode).toBe(0);
  });

  it('says nothing is left to change, with each row it looked at', () => {
    const { lines, exitCode } = report({
      steps: [
        step({
          kept: ['Loại chứng từ A: người dùng đã đặt'],
          upToDate: ['Loại chứng từ B đã là Có'],
          missing: ['Loại chứng từ C'],
        }),
      ],
    });

    expect(lines).toEqual(
      expect.arrayContaining([
        '  Giữ nguyên: Loại chứng từ A: người dùng đã đặt',
        '  Đã đúng: Loại chứng từ B đã là Có',
        '  Không tìm thấy: Loại chứng từ C',
      ]),
    );
    expect(lines.at(-1)).toBe(
      'TỔNG KẾT: không còn gì để đổi. Giữ nguyên 1 dòng người dùng đã sửa, 1 dòng đã đúng, 1 dòng không tìm thấy.',
    );
    expect(exitCode).toBe(0);
  });

  it('R53 a step that fails says which steps are written, which are not, and ends with an error', () => {
    const { lines, exitCode } = report({
      runBy: 'Nguyễn Văn A',
      steps: [
        step({ name: 'one', changed: [CHANGE] }),
        step({ name: 'two', status: 'FAILED', error: 'mất kết nối' }),
        step({ name: 'three', status: 'NOT_RUN' }),
      ],
    });

    expect(lines).toContain(
      '  LỖI: bước này dừng giữa chừng và không ghi gì. Chi tiết: mất kết nối',
    );
    expect(lines).toContain('  Chưa chạy, vì bước trước bị lỗi.');
    expect(lines.at(-1)).toBe(
      'TỔNG KẾT: DỪNG VÌ LỖI. Bước đã xong: one. Bước lỗi, không ghi gì: two. Bước chưa chạy: three. Sửa lỗi rồi chạy lại đúng lệnh vừa chạy: bước đã xong không bị đổi lần nữa.',
    );
    expect(exitCode).toBe(1);
  });
});
