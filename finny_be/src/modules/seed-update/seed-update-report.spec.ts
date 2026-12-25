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
  pending: [],
  notes: [],
  blocked: [],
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
      'TỔNG KẾT: sẽ đổi 1 dòng, giữ nguyên 0 dòng người dùng đã sửa, 0 dòng đã đúng, 0 dòng không tìm thấy, 0 dòng chưa đổi được. Chưa ghi gì. Muốn ghi: chạy lại lệnh này, thêm --apply --run-by "<họ tên người chạy>".',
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
      'TỔNG KẾT: đã đổi 1 dòng, giữ nguyên 0 dòng người dùng đã sửa, 0 dòng đã đúng, 0 dòng không tìm thấy, 0 dòng chưa đổi được. Kiểm lại: chạy thử lần nữa, phải báo không còn gì để đổi.',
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
      'TỔNG KẾT: không còn gì để đổi. Giữ nguyên 1 dòng người dùng đã sửa, 1 dòng đã đúng, 1 dòng không tìm thấy, 0 dòng chưa đổi được.',
    );
    expect(exitCode).toBe(0);
  });

  it('US-13 prints what to look at under the rows, and counts it apart', () => {
    const { lines, exitCode } = report({
      steps: [step({ changed: [CHANGE], notes: ['21512 đã có bút toán'] })],
    });

    expect(lines).toContain('  Lưu ý: 21512 đã có bút toán');
    expect(lines.at(-1)).toContain('TỔNG KẾT: sẽ đổi 1 dòng');
    expect(exitCode).toBe(0);
  });

  it('US-13 R09, E47 a blocked step says why, the others are counted, and it ends with an error', () => {
    const steps = [
      step({
        name: 'one',
        status: 'BLOCKED',
        kept: ['5112'],
        blocked: ['5118 trùng của Hoàn Long'],
      }),
      step({ name: 'two', changed: [CHANGE] }),
    ];
    const written = report({ runBy: 'Nguyễn Văn A', steps });

    expect(written.lines).toContain('  Dừng: 5118 trùng của Hoàn Long');
    expect(written.lines).toContain('  Giữ nguyên: 5112');
    expect(written.lines).toContain(`  Đã đổi: ${CHANGE}`);
    expect(written.lines.at(-1)).toBe(
      'TỔNG KẾT: đã đổi 1 dòng, giữ nguyên 1 dòng người dùng đã sửa, 0 dòng đã đúng, 0 dòng không tìm thấy, 0 dòng chưa đổi được. Kiểm lại: chạy thử lần nữa, phải không còn dòng Sẽ đổi. CÓ BƯỚC BỊ DỪNG, không ghi gì: one. Xử lý xong lý do ghi ở dòng Dừng rồi chạy lại lệnh này.',
    );
    expect(written.exitCode).toBe(1);

    const looked = report({ steps });
    expect(looked.lines.at(-1)).toContain('CÓ BƯỚC BỊ DỪNG, không ghi gì: one.');
    expect(looked.exitCode).toBe(1);
  });

  describe('US-13 rows that should change and cannot yet', () => {
    const waiting = step({ pending: ['NV005 dòng 1 không đổi', 'NV006 dòng 1 không đổi'] });

    it('are printed as Lưu ý and never summed up as nothing left', () => {
      const { lines, exitCode } = report({ steps: [waiting] });

      expect(lines).toContain('  Lưu ý: NV005 dòng 1 không đổi');
      expect(lines.at(-1)).toBe(
        'TỔNG KẾT: lần này không đổi dòng nào, nhưng vẫn còn việc chưa xong. Giữ nguyên 0 dòng người dùng đã sửa, 0 dòng đã đúng, 0 dòng không tìm thấy, 2 dòng chưa đổi được. Lý do của dòng chưa đổi được ghi ở nhãn Lưu ý: xử lý xong rồi chạy lại lệnh này.',
      );
      expect(exitCode).toBe(0);
    });

    it('are counted beside the rows written, and the check asks for no Sẽ đổi alone', () => {
      const { lines } = report({
        runBy: 'Nguyễn Văn A',
        steps: [step({ changed: [CHANGE] }), waiting],
      });

      expect(lines.at(-1)).toBe(
        'TỔNG KẾT: đã đổi 1 dòng, giữ nguyên 0 dòng người dùng đã sửa, 0 dòng đã đúng, 0 dòng không tìm thấy, 2 dòng chưa đổi được. Kiểm lại: chạy thử lần nữa, phải không còn dòng Sẽ đổi. Lý do của dòng chưa đổi được ghi ở nhãn Lưu ý: xử lý xong rồi chạy lại lệnh này.',
      );
    });

    it('are none when a note only asks for a look', () => {
      expect(report({ steps: [step({ notes: ['21512 đã có bút toán'] })] }).lines.at(-1)).toMatch(
        /^TỔNG KẾT: không còn gì để đổi\. /,
      );
    });

    it('a blocked step alone is not nothing left either', () => {
      const last = report({
        steps: [step({ name: 'one', status: 'BLOCKED', blocked: ['trùng'] })],
      }).lines.at(-1);

      expect(last).toMatch(
        /^TỔNG KẾT: lần này không đổi dòng nào, nhưng vẫn còn việc chưa xong\. /,
      );
      expect(last).toContain('CÓ BƯỚC BỊ DỪNG, không ghi gì: one.');
    });
  });

  it('US-13 names a blocked step beside one that fails', () => {
    const { lines } = report({
      runBy: 'Nguyễn Văn A',
      steps: [
        step({ name: 'one', status: 'BLOCKED', blocked: ['trùng'] }),
        step({ name: 'two', status: 'FAILED', error: 'mất kết nối' }),
        step({ name: 'three', status: 'NOT_RUN' }),
      ],
    });

    expect(lines.at(-1)).toContain('Bước bị dừng, không ghi gì: one.');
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
