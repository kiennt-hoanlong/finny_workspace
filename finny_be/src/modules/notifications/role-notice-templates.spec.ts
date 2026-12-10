import { ENotificationKind } from './notification-kinds';
import { composeStoredMail } from './notification-templates';

const AT = new Date('2027-01-05T02:15:00.000Z').toISOString();
const SUBJECT = 'Finny: thông báo kiểm soát';
const TAIL = 'lúc 09:15 05/01/2027. Hãy xem lại nếu việc này không theo chỉ đạo';

describe('the control notices of roles and the matrix (FIN-01 Bảng 3.3a)', () => {
  it.each([
    [
      'roles assigned',
      ENotificationKind.RoleAssignedControl,
      {
        actor: 'Quản trị viên',
        accountName: 'Trưởng bộ phận QC',
        roleName: 'Kế toán, Xem báo cáo',
        companyName: 'Mindra',
        at: AT,
      },
      `Quản trị viên vừa gán vai trò Kế toán, Xem báo cáo cho Trưởng bộ phận QC tại Mindra ${TAIL}`,
    ],
    [
      'a role removed',
      ENotificationKind.RoleRemovedControl,
      {
        actor: 'Quản trị viên',
        accountName: 'Trưởng bộ phận QC',
        roleName: 'Kế toán',
        companyName: 'Mindra',
        at: AT,
      },
      `Quản trị viên vừa gỡ vai trò Kế toán của Trưởng bộ phận QC tại Mindra ${TAIL}`,
    ],
    [
      'cells switched on',
      ENotificationKind.RoleCellsSwitchedOnControl,
      {
        actor: 'Quản trị viên',
        roleName: 'Kế toán',
        cells: [
          { module: 'FIN-13', action: 'post' },
          { module: 'FIN-02', action: 'export' },
        ],
        at: AT,
      },
      `Quản trị viên vừa bật quyền Ghi sổ ở FIN-13, Xuất dữ liệu ở FIN-02 cho vai trò Kế toán ${TAIL}`,
    ],
    [
      'a role renamed',
      ENotificationKind.RoleRenamedControl,
      {
        actor: 'Quản trị viên',
        originalName: 'Kế toán',
        oldName: 'Kế toán',
        newName: 'Kế toán viên',
        at: AT,
      },
      `Quản trị viên vừa đổi tên vai trò Kế toán từ Kế toán sang Kế toán viên ${TAIL}`,
    ],
    [
      "a director's session ended",
      ENotificationKind.SessionEndedControl,
      { actor: 'Quản trị viên', accountName: 'Giám đốc Mindra', at: AT },
      `Quản trị viên vừa kết thúc phiên đăng nhập của Giám đốc Mindra ${TAIL}`,
    ],
  ])('words %s', (_, kind, payload, text) => {
    expect(composeStoredMail(kind, payload)).toEqual({ subject: SUBJECT, text });
  });
});
