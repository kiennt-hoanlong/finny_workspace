import { ENoticeReason } from '@finny/shared';
import { composeLarkMail } from './lark-notice-templates';
import {
  ELarkLinkChange,
  ENoticeFailedAdvice,
  ENotificationKind,
  INoticeFailedNotice,
} from './notification-kinds';
import { formatDateTime } from './notification-templates';

// 09:15 15/03/2027 in Viet Nam.
const AT = '2027-03-15T02:15:00.000Z';
const compose = (kind: string, payload: unknown) => composeLarkMail(kind, payload, formatDateTime);
const failed = (over: Partial<INoticeFailedNotice> = {}): INoticeFailedNotice => ({
  title: 'Finny: nhớ đổi mã bên MISA',
  recipientLabel: 'Kế toán trưởng',
  companyName: 'Hoàn Long',
  at: '2027-01-13T02:30:00.000Z',
  reason: ENoticeReason.RecipientNotFound,
  advice: ENoticeFailedAdvice.Resend,
  ...over,
});
const textOf = (payload: INoticeFailedNotice): string | undefined =>
  compose(ENotificationKind.NoticeFailed, payload)?.text;

describe('the notices FIN-04 sends itself ("Tin do FIN-04 gửi"), word for word', () => {
  const change = {
    actor: 'Trưởng bộ phận QC',
    at: AT,
    accountName: 'Trưởng bộ phận QC',
    oldLarkName: 'Kế toán trưởng',
    newLarkName: 'Trưởng bộ phận QC',
  };

  it('dòng 6: the user changed their own link', () => {
    expect(
      compose(ENotificationKind.LarkLinkChangedControl, {
        ...change,
        change: ELarkLinkChange.Changed,
      }),
    ).toEqual({
      subject: 'Finny: thông báo kiểm soát',
      text: 'Trưởng bộ phận QC vừa đổi liên kết tài khoản Lark của mình từ tài khoản Lark của Kế toán trưởng sang tài khoản Lark của Trưởng bộ phận QC lúc 09:15 15/03/2027. Hãy xem lại nếu việc này không theo chỉ đạo',
    });
  });

  it('dòng 6: the user removed their own link', () => {
    expect(
      compose(ENotificationKind.LarkLinkChangedControl, {
        ...change,
        newLarkName: null,
        change: ELarkLinkChange.UnlinkedBySelf,
      })?.text,
    ).toBe(
      'Trưởng bộ phận QC vừa gỡ liên kết tài khoản Lark của mình lúc 09:15 15/03/2027. Hãy xem lại nếu việc này không theo chỉ đạo',
    );
  });

  it('dòng 6: an administrator removed the link', () => {
    expect(
      compose(ENotificationKind.LarkLinkChangedControl, {
        ...change,
        actor: 'Quản trị viên',
        newLarkName: null,
        change: ELarkLinkChange.UnlinkedByAdmin,
      })?.text,
    ).toBe(
      'Quản trị viên vừa gỡ liên kết tài khoản Lark của Trưởng bộ phận QC lúc 09:15 15/03/2027. Hãy xem lại nếu việc này không theo chỉ đạo',
    );
  });

  it('dòng 7: to the Lark account that was replaced or removed', () => {
    expect(
      compose(ENotificationKind.LarkLinkEnded, {
        accountName: 'Trưởng bộ phận QC',
        at: AT,
        isDirector: false,
      }),
    ).toEqual({
      subject: 'Finny: liên kết tài khoản Lark đã đổi',
      text: 'Tài khoản Lark này vừa được gỡ khỏi tài khoản Finny của Trưởng bộ phận QC lúc 09:15 15/03/2027. Nếu không phải bạn làm, hãy báo ngay Tổng giám đốc',
    });
  });

  it('dòng 7: a CEO is told to warn an administrator', () => {
    expect(
      compose(ENotificationKind.LarkLinkEnded, {
        accountName: 'Tổng giám đốc',
        at: AT,
        isDirector: true,
      })?.text,
    ).toBe(
      'Tài khoản Lark này vừa được gỡ khỏi tài khoản Finny của Tổng giám đốc lúc 09:15 15/03/2027. Nếu không phải bạn làm, hãy báo ngay quản trị viên',
    );
  });

  it('dòng 11: to the Lark account just linked', () => {
    expect(
      compose(ENotificationKind.LarkLinkConfirmed, { accountName: 'Trưởng bộ phận QC' }),
    ).toEqual({
      subject: 'Finny: tài khoản Lark vừa được liên kết',
      text: 'Tài khoản Lark này vừa được liên kết với Finny của Trưởng bộ phận QC. Không phải bạn? Hãy báo quản trị viên',
    });
  });

  it('cuts a name to 100 characters and drops control characters: it never runs as anything', () => {
    const text = compose(ENotificationKind.LarkLinkConfirmed, {
      accountName: `A\u0007${'b'.repeat(150)}`,
    })?.text;

    expect(text).toContain(` của A${'b'.repeat(99)}. `);
  });

  it('answers nothing for a kind that is not its own', () => {
    expect(compose(ENotificationKind.TemporaryLock, {})).toBeNull();
  });
});

describe('dòng 9 and "Câu của tin báo quản trị viên theo trường hợp", word for word', () => {
  it('the general form', () => {
    expect(compose(ENotificationKind.NoticeFailed, failed())).toEqual({
      subject: 'Không gửi được thông báo cho Kế toán trưởng',
      text: 'Thông báo Finny: Finny: nhớ đổi mã bên MISA gửi Kế toán trưởng của Hoàn Long lúc 09:30 13/01/2027 không tới được qua Lark. Lark: Không tìm thấy tài khoản Lark của người nhận. Hãy mở Thông báo đã gửi, xử lý nguyên nhân rồi gửi lại',
    });
  });

  it('a notice of no company drops "của <tên pháp nhân>"', () => {
    expect(
      textOf(
        failed({
          title: 'Finny: thông báo kiểm soát',
          recipientLabel: 'Tổng giám đốc',
          companyName: null,
          at: AT,
        }),
      ),
    ).toBe(
      'Thông báo Finny: Finny: thông báo kiểm soát gửi Tổng giám đốc lúc 09:15 15/03/2027 không tới được qua Lark. Lark: Không tìm thấy tài khoản Lark của người nhận. Hãy mở Thông báo đã gửi, xử lý nguyên nhân rồi gửi lại',
    );
  });

  it('the company has no administrator', () => {
    expect(
      textOf(
        failed({
          title: 'Finny: thông báo kiểm soát',
          recipientLabel: 'Tổng giám đốc',
          companyName: 'Mindra',
          advice: ENoticeFailedAdvice.AppointAdministrator,
        }),
      ),
    ).toBe(
      'Thông báo Finny: Finny: thông báo kiểm soát gửi Tổng giám đốc của Mindra lúc 09:30 13/01/2027 không tới được qua Lark. Lark: Không tìm thấy tài khoản Lark của người nhận. Mindra chưa có quản trị viên. Hãy gán vai trò Quản trị ở Mindra cho một người để gửi lại thông báo',
    );
  });

  const forAdministrator = {
    title: 'Finny: việc chạy nền bị hỏng',
    recipientLabel: 'quản trị viên',
    companyName: null,
    at: '2027-01-05T02:15:00.000Z',
    advice: ENoticeFailedAdvice.TellRecipient,
  };

  it('a stand-in for the administrator, when the Lark account is the cause', () => {
    expect(textOf(failed(forAdministrator))).toBe(
      'Thông báo Finny: Finny: việc chạy nền bị hỏng gửi quản trị viên lúc 09:15 05/01/2027 không tới được qua Lark. Lark: Không tìm thấy tài khoản Lark của người nhận. Hãy báo quản trị viên kiểm tra tài khoản Lark của quản trị viên',
    );
  });

  it('a stand-in for the administrator, for any other reason', () => {
    expect(
      textOf(
        failed({
          ...forAdministrator,
          at: '2027-01-06T02:20:00.000Z',
          reason: ENoticeReason.Rejected,
        }),
      ),
    ).toBe(
      'Thông báo Finny: Finny: việc chạy nền bị hỏng gửi quản trị viên lúc 09:20 06/01/2027 không tới được qua Lark. Lark: Lark từ chối gửi. Hãy báo quản trị viên xử lý nguyên nhân ở trên',
    );
  });

  const hidden = { title: null, at: '2027-01-06T16:05:00.000Z' };

  it('a notice whose title an administrator must not see', () => {
    expect(textOf(failed(hidden))).toBe(
      'Một thông báo gửi Kế toán trưởng của Hoàn Long lúc 23:05 06/01/2027 không tới được qua Lark. Lark: Không tìm thấy tài khoản Lark của người nhận. Hãy báo Kế toán trưởng xử lý nguyên nhân ở trên',
    );
  });

  const unknown = { reason: ENoticeReason.DeliveryUnknown, at: '2027-06-10T02:00:00.000Z' };

  it('nobody knows whether the message arrived', () => {
    expect(compose(ENotificationKind.NoticeFailed, failed(unknown))).toEqual({
      subject: 'Chưa rõ thông báo đã tới Kế toán trưởng chưa',
      text: 'Thông báo Finny: Finny: nhớ đổi mã bên MISA gửi Kế toán trưởng của Hoàn Long lúc 09:00 10/06/2027 chưa rõ đã tới qua Lark chưa. Hãy hỏi Kế toán trưởng, chưa có tin thì mở Thông báo đã gửi và gửi lại',
    });
  });

  it('the same, when the company has no administrator', () => {
    expect(
      textOf(
        failed({
          ...unknown,
          recipientLabel: 'Tổng giám đốc',
          companyName: 'Mindra',
          advice: ENoticeFailedAdvice.AppointAdministrator,
        }),
      ),
    ).toMatch(
      /chưa rõ đã tới qua Lark chưa\. Hãy hỏi Tổng giám đốc\. Mindra chưa có quản trị viên, chưa có tin thì gán vai trò Quản trị ở Mindra cho một người để gửi lại$/,
    );
  });

  it('the same, for a stand-in for the administrator', () => {
    expect(textOf(failed({ ...unknown, ...forAdministrator }))).toMatch(
      /chưa rõ đã tới qua Lark chưa\. Hãy hỏi quản trị viên đã có tin chưa$/,
    );
  });

  it('the same, for a notice whose title must stay hidden', () => {
    expect(textOf(failed({ ...unknown, ...hidden }))).toBe(
      'Một thông báo gửi Kế toán trưởng của Hoàn Long lúc 23:05 06/01/2027 chưa rõ đã tới qua Lark chưa. Hãy hỏi Kế toán trưởng đã có tin chưa',
    );
  });
});
