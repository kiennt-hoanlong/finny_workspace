import { ELarkFailure, LarkError } from './lark-error';

/** FIN-04 "Ô thiết lập khi cài đặt": the two fields of the connection, by the names of the spec. */
const APP_ID_FIELD = 'Lark: Mã ứng dụng Finny trên Lark';
const APP_SECRET_FIELD = 'Lark: Khóa truy cập';
const APP_ID_MAX_LENGTH = 100;
const APP_SECRET_MAX_LENGTH = 200;

export interface ILarkCheckReport {
  lines: string[];
  exitCode: 0 | 1;
}

/** The sentence of the spec for a field that is wrong, word for word. */
const refuse = (field: string, reason: string): ILarkCheckReport => ({
  lines: [
    `Ô ${field} không hợp lệ: ${reason}. Chưa khai kết nối nào. Hãy sửa ô rồi chạy lại lệnh cài đặt`,
  ],
  exitCode: 1,
});

/** What is wrong with the two values as typed, before Lark is asked anything; `null` when nothing. */
export const checkLarkFields = (
  appId: string | undefined,
  appSecret: string | undefined,
): ILarkCheckReport | null => {
  if (!appId) {
    return refuse(APP_ID_FIELD, 'để trống');
  }
  if (appId.length > APP_ID_MAX_LENGTH) {
    return refuse(APP_ID_FIELD, `dài quá ${APP_ID_MAX_LENGTH} ký tự`);
  }
  if (!appSecret) {
    return refuse(APP_SECRET_FIELD, 'để trống');
  }
  if (appSecret.length > APP_SECRET_MAX_LENGTH) {
    return refuse(APP_SECRET_FIELD, `dài quá ${APP_SECRET_MAX_LENGTH} ký tự`);
  }
  return null;
};

/** What Lark answered when asked for a token. The secret is never part of a line. */
export const reportLarkAnswer = (error: unknown): ILarkCheckReport => {
  if (error === null) {
    return {
      lines: ['Kết nối Lark dùng được: Lark chấp nhận mã ứng dụng và khóa truy cập'],
      exitCode: 0,
    };
  }
  if (error instanceof LarkError && error.kind === ELarkFailure.Credentials) {
    return refuse(APP_SECRET_FIELD, 'Lark không chấp nhận mã ứng dụng và khóa truy cập này');
  }
  return {
    lines: ['Không kết nối được Lark nên chưa kiểm tra được kết nối. Hãy thử lại sau'],
    exitCode: 1,
  };
};
