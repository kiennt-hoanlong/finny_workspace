import { EDepartmentStatus, ICreatePriorLeaverInput } from '@finny/shared';
import { IGroup, ISession, openSession } from './actors';
import { IReply } from './api';
import { ITestApp } from './app';

/** The head of HR, working at Mindra: who adds the records of these tests. */
export const openHrAtMindra = (app: ITestApp, group: IGroup): Promise<ISession> =>
  openSession(app, group.people.hrHead.email, { companyId: group.mindra.id });

export const findDepartmentId = async (app: ITestApp, companyId: string): Promise<string> => {
  const { id } = await app.prisma.department.findFirstOrThrow({
    where: { companyId, status: EDepartmentStatus.Active },
    orderBy: { code: 'asc' },
    select: { id: true },
  });
  return id;
};

/**
 * "Hồ sơ L" of the test cases of TASK-1359: NV0019, who left on 30/11/2026, before the group used
 * Finny (FIN-01 QT-43.8), without any personal number.
 */
export const composePriorLeaver = (
  departmentId: string,
  overrides: Record<string, unknown> = {},
): ICreatePriorLeaverInput & Record<string, unknown> => ({
  code: 'NV0019',
  fullName: 'Hoàng Thị Lụa',
  departmentId,
  jobTitle: null,
  managerId: null,
  citizenId: null,
  personalTaxCode: null,
  socialInsuranceNo: null,
  hireDate: null,
  resignationDate: '2026-11-30',
  ...overrides,
});

/** "Hồ sơ L" at Mindra, added through the API as HR does; answers its id. */
export const addPriorLeaver = async (
  app: ITestApp,
  group: IGroup,
  overrides: Record<string, unknown> = {},
): Promise<string> => {
  const hr = await openHrAtMindra(app, group);
  const reply: IReply = await app.api.post('/employees/prior-leavers', {
    token: hr.token,
    companyId: hr.companyId,
    body: composePriorLeaver(await findDepartmentId(app, group.mindra.id), overrides),
  });
  if (reply.status !== 201) {
    throw new Error(
      `adding a prior leaver answered ${reply.status}: ${JSON.stringify(reply.body)}`,
    );
  }
  return (reply.data as { id: string }).id;
};
