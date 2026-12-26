import { EAuditAction, EDepartmentStatus } from '@finny/shared';
import { composeDepartmentEntry } from '../../departments/department-store';
import { EMPTY_PLAN, ISeedUpdateStep } from '../seed-update-step';

const COMPANY_CODE = 'HL';
const NAME = 'Bộ phận Nhân sự';

/**
 * FIN-01 QT-17 h, QT-47.2 a (TASK-1353): the initial setup now marks "Bộ phận Nhân sự" of Hoàn Long
 * as the HR department, whose head confirms payroll account requests (QT-44.5). A database set up
 * before that has the department without the mark. It is set only when nothing is in doubt: Hoàn
 * Long has exactly one department in use of that name, and no department of Hoàn Long carries the
 * mark yet. Anything else is left to the HR role, who marks the right department on "Phòng ban".
 */
export const hrDepartmentFlagStep: ISeedUpdateStep = {
  name: 'hr-department-flag',
  title: 'Bộ phận Nhân sự của Hoàn Long mang dấu Là Bộ phận Nhân sự',
  plan: async (tx) => {
    const company = await tx.company.findUnique({
      where: { code: COMPANY_CODE },
      select: { id: true },
    });
    if (company === null) {
      return { ...EMPTY_PLAN, missing: [`Pháp nhân ${COMPANY_CODE}`] };
    }
    const marked = await tx.department.findFirst({
      where: { companyId: company.id, isHrDepartment: true },
      select: { code: true, name: true },
    });
    if (marked !== null) {
      const line = `Phòng ban ${marked.code} ${marked.name} của ${COMPANY_CODE} đã mang dấu Là Bộ phận Nhân sự`;
      return marked.name === NAME
        ? { ...EMPTY_PLAN, upToDate: [line] }
        : { ...EMPTY_PLAN, kept: [`${line}: người dùng đã tự đặt`] };
    }
    const named = await tx.department.findMany({
      where: { companyId: company.id, name: NAME, status: EDepartmentStatus.Active },
      select: { id: true, code: true },
    });
    const [department] = named;
    if (department === undefined) {
      return { ...EMPTY_PLAN, missing: [`Phòng ban đang dùng tên ${NAME} của ${COMPANY_CODE}`] };
    }
    if (named.length > 1) {
      return {
        ...EMPTY_PLAN,
        kept: [
          `${COMPANY_CODE} có ${named.length} phòng ban đang dùng tên ${NAME}: không tự chọn, người giữ vai trò Nhân sự đặt dấu ở màn hình Phòng ban`,
        ],
      };
    }
    return {
      ...EMPTY_PLAN,
      changes: [
        {
          text: `Phòng ban ${department.code} ${NAME} của ${COMPANY_CODE}, ô Là Bộ phận Nhân sự: Không -> Có`,
          write: async (client) => {
            await client.department.update({
              where: { id: department.id },
              data: { isHrDepartment: true },
            });
          },
          entry: composeDepartmentEntry(EAuditAction.Update, department.id, company.id, {
            before: { isHrDepartment: false },
            after: { isHrDepartment: true },
          }),
        },
      ],
    };
  },
};
