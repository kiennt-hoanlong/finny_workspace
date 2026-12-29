import { ENoticeReason, ENoticeResendResult, ENoticeStatus } from '@finny/shared';

import { createI18n } from '@/i18n';

import { composeBatchSummary, composeOutcomeText, findNoticeTodo } from './format';

import type { INoticeResendBatch } from '@finny/shared';

const batch = (counts: Partial<INoticeResendBatch>): INoticeResendBatch => ({
  id: 'batch',
  total: 9,
  isFinished: true,
  sent: 0,
  failed: 0,
  waiting: 0,
  stopped: 0,
  locked: 0,
  skipped: 0,
  ...counts,
});

describe('notice format (FIN-04 UC-02)', () => {
  const t = createI18n('vi').getFixedT('vi', 'notice');

  it.each([
    [{ sent: 9 }, 'Đã gửi lại 9 thông báo'],
    [{ sent: 8, failed: 1 }, 'Đã gửi lại 8 thông báo, 1 thông báo vẫn lỗi'],
    [
      { sent: 7, failed: 1, skipped: 1 },
      'Đã gửi lại 7 thông báo, 1 thông báo vẫn lỗi, bỏ qua 1 thông báo đã được người khác gửi lại',
    ],
    [{ skipped: 9 }, 'Đã gửi lại 0 thông báo, bỏ qua 9 thông báo đã được người khác gửi lại'],
    [
      { sent: 5, waiting: 3, stopped: 1 },
      'Đã gửi lại 5 thông báo, 3 thông báo đang chờ Lark, 1 thông báo không gửi nữa',
    ],
    [
      { sent: 6, failed: 1, locked: 2 },
      'Đã gửi lại 6 thông báo, 1 thông báo vẫn lỗi, 2 thông báo chưa gửi lại được vì người nhận đang Đã khóa',
    ],
  ])('writes the closing sentence of a batch as the spec does (A2): %o', (counts, sentence) => {
    expect(composeBatchSummary(batch(counts), t)).toBe(sentence);
  });

  it.each([
    [
      {
        result: ENoticeResendResult.Failed,
        reason: ENoticeReason.DeliveryUnknown,
        isPaused: false,
      },
      'Gửi lại không thành công: Chưa rõ tin đã tới chưa',
      'Hãy hỏi người nhận trước khi gửi lại',
    ],
    [
      { result: ENoticeResendResult.Waiting, reason: null, isPaused: true },
      'Finny đang tạm dừng gửi qua Lark',
      'Hãy chờ, thông báo sẽ tự gửi khi gửi được',
    ],
    [
      { result: ENoticeResendResult.Waiting, reason: null, isPaused: false },
      'Chưa kết nối được Lark',
      'Hãy chờ, thông báo sẽ tự gửi khi gửi được',
    ],
    [
      { result: ENoticeResendResult.Stopped, reason: null, isPaused: false },
      'Người nhận đã nghỉ việc hoặc Đã khóa quá 14 ngày nên thông báo không gửi nữa',
      'Hãy báo trực tiếp người đang làm việc này nếu cần',
    ],
    [
      { result: ENoticeResendResult.RecipientLocked, reason: null, isPaused: false },
      'Người nhận đang Đã khóa nên chưa gửi lại được',
      'Hãy gửi lại sau khi tài khoản được mở khóa',
    ],
  ])(
    'splits the sentence of an unsent notice in two lines (E2, E5 to E7): %o',
    (outcome, title, action) => {
      expect(composeOutcomeText(outcome, t)).toEqual({ title, action });
    },
  );

  it('has a line of "Việc cần làm" for a failed notice only', () => {
    const reason = ENoticeReason.WaitedTooLong;
    expect(findNoticeTodo({ status: ENoticeStatus.Failed, reason }, t)).toBe(
      'Kiểm tra Lark hoạt động rồi bấm "Gửi lại"',
    );
    expect(findNoticeTodo({ status: ENoticeStatus.Stopped, reason }, t)).toBeNull();
    expect(
      findNoticeTodo({ status: ENoticeStatus.Failed, reason: ENoticeReason.LarkSilent }, t),
    ).toBeNull();
  });
});
