import { checkLarkFields, reportLarkAnswer } from './lark-check';
import { ELarkFailure, LarkError } from './lark-error';

describe('the check of the Lark connection ("Ô thiết lập khi cài đặt")', () => {
  it('finds nothing wrong with two values that are filled in', () => {
    expect(checkLarkFields('cli_a61f0c', 'secret')).toBeNull();
  });

  it.each([
    [
      undefined,
      'secret',
      'Ô Lark: Mã ứng dụng Finny trên Lark không hợp lệ: để trống. Chưa khai kết nối nào. Hãy sửa ô rồi chạy lại lệnh cài đặt',
    ],
    [
      'x'.repeat(101),
      'secret',
      'Ô Lark: Mã ứng dụng Finny trên Lark không hợp lệ: dài quá 100 ký tự. Chưa khai kết nối nào. Hãy sửa ô rồi chạy lại lệnh cài đặt',
    ],
    [
      'cli_a61f0c',
      '',
      'Ô Lark: Khóa truy cập không hợp lệ: để trống. Chưa khai kết nối nào. Hãy sửa ô rồi chạy lại lệnh cài đặt',
    ],
    [
      'cli_a61f0c',
      'x'.repeat(201),
      'Ô Lark: Khóa truy cập không hợp lệ: dài quá 200 ký tự. Chưa khai kết nối nào. Hãy sửa ô rồi chạy lại lệnh cài đặt',
    ],
  ])('stops with the sentence of the spec for a field that is wrong', (appId, appSecret, line) => {
    expect(checkLarkFields(appId, appSecret)).toEqual({ lines: [line], exitCode: 1 });
  });

  it('says the connection works when Lark gave a token', () => {
    expect(reportLarkAnswer(null).exitCode).toBe(0);
  });

  it('names the key when Lark refuses it, and never prints it', () => {
    const report = reportLarkAnswer(
      new LarkError('Lark 10014: secret-value', ELarkFailure.Credentials, 10014),
    );

    expect(report).toEqual({
      lines: [
        'Ô Lark: Khóa truy cập không hợp lệ: Lark không chấp nhận mã ứng dụng và khóa truy cập này. Chưa khai kết nối nào. Hãy sửa ô rồi chạy lại lệnh cài đặt',
      ],
      exitCode: 1,
    });
  });

  it('says it could not check when Lark was out of reach', () => {
    const report = reportLarkAnswer(new LarkError('timeout', ELarkFailure.Unreachable));

    expect(report.exitCode).toBe(1);
    expect(report.lines[0]).toMatch(/^Không kết nối được Lark/);
  });
});
