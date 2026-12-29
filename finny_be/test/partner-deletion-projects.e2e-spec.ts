import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EPermissionAction,
  EProjectStatus,
  IPartner,
  IWorkingCompany,
} from '@finny/shared';
import { CompanyRole, Prisma, Project } from '@prisma/client';
import { allow, createCompany, ICompanyActor, registerAt } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { mergeThroughSuggestion } from './support/merge';
import { runInOrder } from './support/overlap';
import { allowPartnerDirectory, partnerBody } from './support/partners';
import { partnerSchema } from './support/schemas';
import { versionOf } from './support/versions';

const { View, Create, Update } = EPermissionAction;

/** FIN-03 UC 4.8 3f, QT-12 a: the customer of a project (FIN-02 Bảng 4.15 dòng 4) is only stopped. */
describe('Deleting a partner that is the customer of a project (e2e)', () => {
  let app: ITestApp;
  let hoanLong: IWorkingCompany;
  let mindra: IWorkingCompany;
  /** Deletes partners, working at Hoàn Long: nothing at Mindra. */
  let chiefAccountant: ICompanyActor;
  /** Keeps the projects of Mindra. */
  let ofMindra: ICompanyActor;

  const as = ({ accessToken, companyId }: ICompanyActor) => ({ token: accessToken, companyId });

  const create = async (code: string, name: string): Promise<IPartner> => {
    const reply = await app.api.post('/partners', {
      ...as(chiefAccountant),
      body: partnerBody({ code, name }),
    });
    expect(reply.status).toBe(201);
    return partnerSchema.parse(reply.data);
  };

  const remove = ({ id }: IPartner): Promise<IReply> =>
    app.api.delete(`/partners/${id}`, as(chiefAccountant));

  const projectBody = (customer: IPartner) => ({
    code: 'DA-2027-03',
    name: 'Cổng thanh toán',
    customerPartnerId: customer.id,
    managerUserId: null,
    startDate: '2027-01-10',
    endDate: null,
  });

  const addProject = (customer: IPartner): Promise<IReply> =>
    app.api.post('/projects', { ...as(ofMindra), body: projectBody(customer) });

  const giveProject = async (id: string, customer: IPartner): Promise<IReply> =>
    app.api.patch(`/projects/${id}`, {
      ...as(ofMindra),
      body: { ...projectBody(customer), expectedUpdatedAt: await versionOf(app, 'project', id) },
    });

  /** Past the API: a project of any company, in any status. */
  const storeProject = (
    { id: companyId }: IWorkingCompany,
    code: string,
    customer: IPartner,
    status: EProjectStatus = EProjectStatus.InProgress,
  ): Promise<Project> =>
    app.prisma.project.create({
      data: { companyId, code, name: `Dự án ${code}`, customerPartnerId: customer.id, status },
    });

  const isDeleted = async ({ id }: IPartner): Promise<boolean> =>
    (await app.prisma.partner.findUniqueOrThrow({ where: { id } })).deletedAt !== null;

  const expectRefused = async (partner: IPartner, reply: IReply): Promise<void> => {
    expect([reply.status, reply.code]).toEqual([409, EApiErrorCode.PartnerIsProjectCustomer]);
    // No project is named: whoever deletes may have no role at its company.
    expect(JSON.stringify(reply.body)).not.toContain('DA-20');
    expect(await isDeleted(partner)).toBe(false);
  };

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    await allowPartnerDirectory(app);
    await allow(app, CompanyRole.ACCOUNTANT, [
      [EAuditModule.Fin02, View],
      [EAuditModule.Fin02, Create],
      [EAuditModule.Fin02, Update],
    ]);
    hoanLong = await createCompany(app, { code: 'HL', name: 'Công ty Hoàn Long' });
    mindra = await createCompany(app, { code: 'MDR', name: 'Công ty Mindra' });
    chiefAccountant = await registerAt(app, hoanLong, [CompanyRole.CHIEF_ACCOUNTANT]);
    ofMindra = await registerAt(app, mindra, [CompanyRole.ACCOUNTANT]);
  });

  afterAll(() => app.close());

  it('keeps the customer of a project of another company, until the project names another (S2)', async () => {
    const customer = await create('KH-09', 'Cty Sao Mai');
    const other = await create('KH-10', 'Cty Hồng Hà');
    expect((await addProject(customer)).status).toBe(201);
    const project = await app.prisma.project.findFirstOrThrow();

    await expectRefused(customer, await remove(customer));

    expect(await app.prisma.project.findFirstOrThrow()).toEqual(project);
    expect(
      await app.prisma.auditLog.count({
        where: { objectType: EAuditObjectType.Partner, action: EAuditAction.Delete },
      }),
    ).toBe(0);

    expect((await giveProject(project.id, other)).status).toBe(200);
    expect((await remove(customer)).status).toBe(204);
    await expectRefused(other, await remove(other));
  });

  it('answers the same for a closed project, and for several', async () => {
    const customer = await create('KH-09', 'Cty Sao Mai');
    await storeProject(mindra, 'DA-2026-01', customer, EProjectStatus.Closed);

    await expectRefused(customer, await remove(customer));

    await storeProject(mindra, 'DA-2027-03', customer);
    await storeProject(hoanLong, 'DA-2027-04', customer);
    await expectRefused(customer, await remove(customer));
  });

  it('comes before the merge the partner took part in (3b), a project of the one merged too', async () => {
    const kept = await create('KH-01', 'Cty Sao Mai');
    const merged = await create('KH-02', 'Cty Sao Mai Hà Nội');
    const project = await storeProject(mindra, 'DA-2027-03', merged);
    await mergeThroughSuggestion(app, kept, merged);

    // The project shows the partner kept as its customer.
    await expectRefused(kept, await remove(kept));
    // 3e comes first of all.
    expect((await remove(merged)).code).toBe(EApiErrorCode.PartnerMerged);

    await app.prisma.project.delete({ where: { id: project.id } });
    expect((await remove(kept)).code).toBe(EApiErrorCode.PartnerInConfirmedMerge);
  });

  describe('a project that picks the partner while it is being deleted', () => {
    const hold =
      ({ id }: IPartner) =>
      (tx: Prisma.TransactionClient): Promise<unknown> =>
        tx.$queryRaw`SELECT "id" FROM "partners" WHERE "id" = ${id} FOR UPDATE`;

    /** The deletion and the save sent at once, the one `place` names first: what each answered. */
    const race = async (
      place: string,
      customer: IPartner,
      save: () => Promise<IReply>,
    ): Promise<IReply[]> => {
      const deletion = (): Promise<IReply> => remove(customer);
      return place === 'first'
        ? runInOrder(app, hold(customer), deletion, save)
        : (await runInOrder(app, hold(customer), save, deletion)).reverse();
    };

    /** One of the two is refused, and says why; no project is left naming a partner deleted. */
    const expectOneSaved = async (
      customer: IPartner,
      replies: IReply[],
      savedStatus: number,
    ): Promise<void> => {
      const answers = replies.map(({ status, code }) => [status, code]);
      const projects = await app.prisma.project.count({
        where: { customerPartnerId: customer.id },
      });
      expect({ answers, projects }).toEqual(
        (await isDeleted(customer))
          ? {
              answers: [
                [204, undefined],
                [400, EApiErrorCode.ProjectCustomerNotSelectable],
              ],
              projects: 0,
            }
          : {
              answers: [
                [409, EApiErrorCode.PartnerIsProjectCustomer],
                [savedStatus, undefined],
              ],
              projects: 1,
            },
      );
    };

    it.each(['first', 'second'])('a new project (the deletion comes %s)', async (place) => {
      const customer = await create('KH-09', 'Cty Sao Mai');

      const replies = await race(place, customer, () => addProject(customer));

      await expectOneSaved(customer, replies, 201);
    });

    it.each(['first', 'second'])('a project edited (the deletion comes %s)', async (place) => {
      const customer = await create('KH-09', 'Cty Sao Mai');
      const other = await create('KH-10', 'Cty Hồng Hà');
      const { id } = await storeProject(mindra, 'DA-2027-03', other);

      const replies = await race(place, customer, () => giveProject(id, customer));

      await expectOneSaved(customer, replies, 200);
    });
  });
});
