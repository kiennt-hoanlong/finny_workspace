import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  ECompanyRole,
  ECompanyStatus,
  EPartnerCodeChangeDecision,
  EPartnerCodeChangeStatus,
  EPartnerCodeChangeStepStatus,
  EPartnerStatus,
  ICodedRef,
  IPartnerCodeChangePreview,
  PARTNER_CODE_CHANGE_STEP_ROLES,
  TPartnerCodeChangeStepRole,
} from '@finny/shared';
import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { isUniqueViolation, uniqueViolationFields } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { PartnerEntriesService } from '../journal/partner-entries.service';
import { ACTIVE_USER_WHERE } from '../users/active-user';
import { CreatePartnerCodeChangeDto } from './dto/create-partner-code-change.dto';
import {
  ApprovePartnerCodeChangeDto,
  RejectPartnerCodeChangeDto,
} from './dto/decide-partner-code-change.dto';
import { PartnerAuditService, partnerAuditEntry, TAuditValues } from './partner-audit.service';
import {
  ICodeChangeNoticeSubject,
  PartnerCodeChangeNoticesService,
} from './partner-code-change-notices.service';
import {
  areCodeChangeStepsDone,
  findCodeChangeViewerRights,
  findLastResortMarks,
  findWaitingStepDeciderIds,
  ICodeChangeDeciders,
  ICodeChangeFacts,
  isCodeChangeStepRole,
  resolveCodeChangeSteps,
  toFallbackOrder,
} from './partner-code-change.rules';
import {
  CODE_CHANGE_SELECT,
  ICodeChangeCompany,
  IPartnerCodeChangeView,
  TCodeChangeRow,
  TCompanyRefOf,
  toCodeChangeFacts,
  toCodeChangeView,
  toCompanyView,
} from './partner-code-change.view';
import { isPartnerCodeTaken } from './partner-codes';
import { PartnerControlNoticesService } from './partner-control-notices.service';
import { partnerCodeTakenError } from './partner-errors';
import { PartnerMisaRemindersService } from './partner-misa-reminders.service';
import { isAlreadySaved } from './partner-repeats';
import { LIVE_PARTNER } from './partner-scope';
import { PartnerVersionsService } from './partner-versions.service';

const { Pending, Approved, Rejected, Withdrawn } = EPartnerCodeChangeStatus;

/** Reads go through the client or a transaction alike. */
type TClient = Prisma.TransactionClient;

/** QT-18: a line about a request, which belongs to the company it was sent at. */
const codeChangeEntry = (
  action: EAuditAction,
  change: { id: string; approverCompanyId: string },
  before: TAuditValues | null,
  after: TAuditValues,
): IAuditEntry =>
  partnerAuditEntry(action, EAuditObjectType.PartnerCodeChange, change.id, {
    companyId: change.approverCompanyId,
    before,
    after,
  });

/** Who could decide the steps now, and the companies the request page names. */
export interface IDecidersContext {
  deciders: ICodeChangeDeciders;
  companyOf: TCompanyRefOf;
  companies: ReadonlyMap<string, ICodeChangeCompany>;
}

const notFoundError = (): NotFoundException =>
  new NotFoundException('Partner code change request not found');

const decidedError = (): AppException =>
  new AppException(
    HttpStatus.CONFLICT,
    EApiErrorCode.PartnerCodeChangeDecided,
    'The request is closed, or the step named no longer waits',
  );

const pendingError = (): AppException =>
  new AppException(
    HttpStatus.CONFLICT,
    EApiErrorCode.PartnerCodeChangePending,
    'The partner already has a code change request waiting',
  );

const permissionError = (message: string): AppException =>
  new AppException(HttpStatus.FORBIDDEN, EApiErrorCode.PermissionDenied, message);

/** UC 4.10 4f: every write for an inactive company is blocked (FIN-01 QT-16.2). */
const companyInactiveError = (): AppException =>
  new AppException(
    HttpStatus.FORBIDDEN,
    EApiErrorCode.CompanyInactive,
    'This company is inactive: it can only be looked at',
  );

/** A request belongs to the submitter's working company (QT-24.2 a). */
const requireWorkingCompany = (user: IAuthUser): string => {
  if (user.activeCompanyId === null) {
    throw permissionError('A code change request belongs to a working company: choose one');
  }
  return user.activeCompanyId;
};

/** A request as `viewerId` sees it: its steps, and what they may do to it now. */
const presentCodeChange = (
  row: TCodeChangeRow,
  viewerId: string,
  { deciders, companyOf }: IDecidersContext,
): IPartnerCodeChangeView => {
  const facts = toCodeChangeFacts(row);
  const steps = resolveCodeChangeSteps(facts, deciders);
  const isCompanyActive = row.approverCompany.status === ECompanyStatus.Active;
  const rights = findCodeChangeViewerRights(facts, steps, viewerId, deciders, isCompanyActive);
  return toCodeChangeView(row, steps, rights, companyOf);
};

/**
 * UC 4.10: code change requests. Anyone signed in reads one (QT-24.2 f); sending one for a partner
 * at the working company needs the Update cell, which the controller checks. The steps are decided
 * by role, not by permission (QT-24.2 c): `partner-code-change.rules.ts` says who decides which.
 *
 * Every command runs in a serializable transaction that reads the request and who holds the roles,
 * then writes: of two people deciding the same step at once, or of a decision and a withdrawal,
 * one goes through and the other is told the request moved on.
 */
@Injectable()
export class PartnerCodeChangesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notices: PartnerCodeChangeNoticesService,
    private readonly controlNotices: PartnerControlNoticesService,
    private readonly misaReminders: PartnerMisaRemindersService,
    private readonly audit: PartnerAuditService,
    private readonly entries: PartnerEntriesService,
    private readonly versions: PartnerVersionsService,
  ) {}

  async findOne(id: string, viewer: IAuthUser): Promise<IPartnerCodeChangeView> {
    const row = await this.prisma.partnerCodeChange.findUnique({
      where: { id },
      select: CODE_CHANGE_SELECT,
    });
    if (!row) {
      throw notFoundError();
    }
    return this.present(row, viewer);
  }

  /**
   * "Đề nghị chờ tôi duyệt" (FIN-01 QT-44.7 f): the requests whose waiting step is the caller's to
   * decide, oldest first. Opening one needs no cell of the matrix (QT-24.2 f). A request of an
   * inactive company stays with whose turn it is, though nobody decides it until the company is
   * active again (QT-24.2 g): the row then says so, with the rights its own page gives.
   */
  async findWaitingFor(viewer: IAuthUser): Promise<IPartnerCodeChangeView[]> {
    const rows = await this.prisma.partnerCodeChange.findMany({
      where: { status: Pending },
      select: CODE_CHANGE_SELECT,
      orderBy: { submittedAt: 'asc' },
    });
    const context = await this.loadDeciders(this.prisma);
    return rows
      .filter((row) => {
        const facts = toCodeChangeFacts(row);
        const steps = resolveCodeChangeSteps(facts, context.deciders);
        // Whose turn it is, as if the company were active.
        const turn = findCodeChangeViewerRights(facts, steps, viewer.id, context.deciders, true);
        return turn.decidableRole !== null;
      })
      .map((row) => presentCodeChange(row, viewer.id, context));
  }

  /** The partner's request that waits, or `null` (UC 4.10 3c). */
  async findPending(partnerId: string, viewer: IAuthUser): Promise<IPartnerCodeChangeView | null> {
    const partner = await this.prisma.partner.findUnique({
      where: { id: partnerId, ...LIVE_PARTNER },
      select: { codeChanges: { where: { status: Pending }, select: CODE_CHANGE_SELECT } },
    });
    if (!partner) {
      throw new NotFoundException('Partner not found');
    }
    const [row] = partner.codeChanges;
    return row ? this.present(row, viewer) : null;
  }

  /** The steps a request of the caller would take now, at their working company. */
  async preview(viewer: IAuthUser): Promise<IPartnerCodeChangePreview> {
    const companyId = requireWorkingCompany(viewer);
    const context = await this.loadDeciders(this.prisma);
    const company = context.companies.get(companyId);
    if (!company) {
      throw new NotFoundException('Company not found');
    }
    const steps = resolveCodeChangeSteps(
      {
        isPending: true,
        companyId,
        submittedById: viewer.id,
        submitterRoles: await this.rolesAt(this.prisma, viewer.id, companyId),
        decisions: [],
        isChiefAccountantPassedOn: false,
      },
      context.deciders,
    );
    return {
      company: toCompanyView(company),
      steps: steps.map(({ role, companyId: stepCompanyId, skipReason }) => ({
        role,
        company: context.companyOf(stepCompanyId),
        skipReason,
      })),
    };
  }

  /**
   * UC 4.10 step 3. The steps are not stored: the submitter's roles are, and decide once which
   * step is skipped (QT-24.3). The index on one waiting request per partner keeps two people
   * sending one at once from making two.
   */
  async create(
    partnerId: string,
    { newCode, reason }: CreatePartnerCodeChangeDto,
    actor: IAuthUser,
    context: IAuditContext,
  ): Promise<IPartnerCodeChangeView> {
    const companyId = requireWorkingCompany(actor);
    const request = { submittedById: actor.id, newCode, reason };
    let sent: { id: string; noticeIds: string[] };
    try {
      sent = await this.prisma.serializable(async (tx) => {
        await this.assertCompanyActive(tx, companyId);
        const partner = await tx.partner.findUnique({
          where: { id: partnerId, ...LIVE_PARTNER },
          select: { code: true, status: true },
        });
        if (!partner) {
          return this.versions.refuseMissingPartner(tx, partnerId, context);
        }
        if (partner.status === EPartnerStatus.Merged) {
          throw await this.versions.mergedPartnerError(tx, partnerId);
        }
        const waitingId = await this.findSentAlready(tx, partnerId, request);
        if (waitingId !== null) {
          return { id: waitingId, noticeIds: [] };
        }
        if (newCode === partner.code || (await isPartnerCodeTaken(tx, newCode, partnerId))) {
          throw partnerCodeTakenError(newCode);
        }
        const change = await tx.partnerCodeChange.create({
          data: {
            partnerId,
            oldCode: partner.code,
            newCode,
            reason,
            approverCompanyId: companyId,
            submittedById: actor.id,
            submitterRoles: await this.rolesAt(tx, actor.id, companyId),
          },
          select: CODE_CHANGE_SELECT,
        });
        await this.audit.record(
          tx,
          context,
          codeChangeEntry(EAuditAction.Create, change, null, {
            partnerId,
            oldCode: change.oldCode,
            newCode,
            reason,
            submitterRoles: change.submitterRoles,
          }),
        );
        const { deciders } = await this.loadDeciders(tx);
        const noticeIds = await this.tellWaitingStep(
          tx,
          change,
          toCodeChangeFacts(change),
          deciders,
          change.submittedAt,
        );
        return { id: change.id, noticeIds };
      });
    } catch (error) {
      if (!isUniqueViolation(error)) {
        throw error;
      }
      const waitingId = await this.findSentAlready(this.prisma, partnerId, request);
      if (waitingId === null) {
        throw pendingError();
      }
      sent = { id: waitingId, noticeIds: [] };
    }
    this.notices.dispatch(sent.noticeIds);
    return this.findOne(sent.id, actor);
  }

  /** UC 4.10 steps 4 to 6: after the last step needed, the partner carries the new code. */
  async approve(
    id: string,
    { role }: ApprovePartnerCodeChangeDto,
    actor: IAuthUser,
    context: IAuditContext,
  ): Promise<IPartnerCodeChangeView> {
    await this.decide(id, role, null, actor, context);
    return this.findOne(id, actor);
  }

  /** UC 4.10 4a, 5a: the request closes and the code stays. */
  async reject(
    id: string,
    { role, reason }: RejectPartnerCodeChangeDto,
    actor: IAuthUser,
    context: IAuditContext,
  ): Promise<IPartnerCodeChangeView> {
    await this.decide(id, role, reason, actor, context);
    return this.findOne(id, actor);
  }

  /** UC 4.10 3d: only the submitter, while the request waits. */
  async withdraw(
    id: string,
    actor: IAuthUser,
    context: IAuditContext,
  ): Promise<IPartnerCodeChangeView> {
    await this.prisma.serializable(async (tx) => {
      const change = await tx.partnerCodeChange.findUnique({
        where: { id },
        select: {
          id: true,
          approverCompanyId: true,
          status: true,
          submittedById: true,
          approverCompany: { select: { status: true } },
        },
      });
      if (!change) {
        throw notFoundError();
      }
      if (change.submittedById !== actor.id) {
        throw permissionError('Only the submitter withdraws a code change request');
      }
      // Only the submitter gets here: their own withdrawal sent again is done (mục 6).
      if (change.status === Withdrawn) {
        return;
      }
      if (change.status !== Pending) {
        throw decidedError();
      }
      if (change.approverCompany.status !== ECompanyStatus.Active) {
        throw companyInactiveError();
      }
      await tx.partnerCodeChange.update({
        where: { id },
        data: { status: Withdrawn, closedAt: new Date() },
      });
      await this.audit.record(
        tx,
        context,
        codeChangeEntry(EAuditAction.Update, change, { status: Pending }, { status: Withdrawn }),
      );
    });
    return this.findOne(id, actor);
  }

  /**
   * `role` is the step the caller saw waiting: another step waiting by then answers
   * `PARTNER_CODE_CHANGE_DECIDED`, so a page left open never decides the step after it. A
   * rejection carries its reason; an approval, `null`. The caller's own decision sent again is
   * taken already, and changes nothing (mục 6).
   */
  private async decide(
    id: string,
    role: TPartnerCodeChangeStepRole,
    rejectReason: string | null,
    actor: IAuthUser,
    context: IAuditContext,
  ): Promise<void> {
    const decision = { changeId: id, approverRole: role, decidedById: actor.id, rejectReason };
    let noticeIds: string[];
    try {
      noticeIds = await this.prisma.serializable(async (tx) => {
        const row = await tx.partnerCodeChange.findUnique({
          where: { id },
          select: CODE_CHANGE_SELECT,
        });
        if (!row) {
          throw notFoundError();
        }
        if (await this.isDecisionTaken(tx, decision)) {
          return [];
        }
        if (row.status !== Pending) {
          throw decidedError();
        }
        if (row.approverCompany.status !== ECompanyStatus.Active) {
          throw companyInactiveError();
        }
        const { deciders } = await this.loadDeciders(tx);
        const facts = toCodeChangeFacts(row);
        const steps = resolveCodeChangeSteps(facts, deciders);
        const waiting = steps.find(({ status }) => status === EPartnerCodeChangeStepStatus.Waiting);
        if (!waiting || waiting.role !== role) {
          throw decidedError();
        }
        const rights = findCodeChangeViewerRights(facts, steps, actor.id, deciders, true);
        if (rights.decidableRole !== role) {
          throw permissionError(
            'Only a holder of the role of the step, at its company, decides it; the submitter, or ' +
              'whoever approved the step before, only when nobody else can',
          );
        }
        const decidedAt = new Date();
        const isApproved = rejectReason === null;
        await tx.partnerCodeChangeApproval.create({
          data: {
            ...decision,
            decision: isApproved
              ? EPartnerCodeChangeDecision.Approved
              : EPartnerCodeChangeDecision.Rejected,
            decidedAt,
            companyId: waiting.companyId,
          },
        });
        if (rejectReason !== null) {
          await tx.partnerCodeChange.update({
            where: { id },
            data: { status: Rejected, closedAt: decidedAt },
          });
          await this.audit.record(
            tx,
            context,
            codeChangeEntry(
              EAuditAction.Update,
              row,
              { status: Pending },
              { status: Rejected, role, rejectReason },
            ),
          );
          // UC 4.10 4a: the submitter learns the outcome.
          return this.notices.recordRejected(tx, [row], rejectReason);
        }
        const step = { role, isApproved, companyId: waiting.companyId, decidedById: actor.id };
        const decided: ICodeChangeFacts = { ...facts, decisions: [...facts.decisions, step] };
        const after = resolveCodeChangeSteps(decided, deciders);
        const isDone = areCodeChangeStepsDone(after);
        await this.audit.record(
          tx,
          context,
          codeChangeEntry(
            EAuditAction.Approve,
            row,
            { status: Pending },
            {
              status: isDone ? Approved : Pending,
              role,
              ...findLastResortMarks(facts, actor.id),
            },
          ),
        );
        if (isDone) {
          return this.applyNewCode(tx, row, actor.id, decidedAt, context);
        }
        return this.tellWaitingStep(tx, row, decided, deciders, decidedAt);
      });
    } catch (error) {
      if (!isUniqueViolation(error)) {
        throw error;
      }
      // The index on the request and the role: the step was decided at the same moment.
      if (!(await this.isDecisionTaken(this.prisma, decision))) {
        throw decidedError();
      }
      return;
    }
    this.notices.dispatch(noticeIds);
  }

  /**
   * QT-24.4 c: tells those who may decide the step that waits now, which came up at `toldAt`, and
   * keeps the turn. Returns the notices, to send once the transaction is saved.
   */
  async tellWaitingStep(
    tx: TClient,
    change: ICodeChangeNoticeSubject,
    facts: ICodeChangeFacts,
    deciders: ICodeChangeDeciders,
    toldAt: Date,
  ): Promise<string[]> {
    const steps = resolveCodeChangeSteps(facts, deciders);
    const waiting = steps.find(({ status }) => status === EPartnerCodeChangeStepStatus.Waiting);
    // A request that waits has one step waiting; one that does not has nobody to tell.
    if (!waiting) {
      return [];
    }
    return this.notices.recordTurn(
      tx,
      change,
      { role: waiting.role, companyId: waiting.companyId, toldAt },
      findWaitingStepDeciderIds(facts, steps, deciders),
    );
  }

  /**
   * UC 4.10 steps 6 and 8: the partner takes the new code and keeps the old one (QT-25). Returns
   * the control notices to every CEO (QT-32 b) and the reminder to change the code in MISA too
   * (QT-25 d), to send once the transaction is saved.
   */
  private async applyNewCode(
    tx: TClient,
    row: TCodeChangeRow,
    actorId: string,
    decidedAt: Date,
    context: IAuditContext,
  ): Promise<string[]> {
    // Another partner may have taken the code since the request was sent.
    if (await isPartnerCodeTaken(tx, row.newCode, row.partner.id)) {
      throw partnerCodeTakenError(row.newCode);
    }
    const before = await this.audit.readPartner(tx, row.partner.id);
    try {
      await tx.partner.update({
        where: { id: row.partner.id },
        data: { code: row.newCode, updatedById: actorId },
      });
    } catch (error) {
      // Taken by a partner saved since the line above asked.
      throw uniqueViolationFields(error).includes('code')
        ? partnerCodeTakenError(row.newCode)
        : error;
    }
    // QT-25 d: every company with entries of the partner, else the request's own.
    const usingCompanyIds = await this.entries.findCompaniesUsing(tx, [row.partner.id]);
    const misaCompanyIds = usingCompanyIds.length > 0 ? usingCompanyIds : [row.approverCompanyId];
    await tx.partnerCodeChange.update({
      where: { id: row.id },
      data: { status: Approved, closedAt: decidedAt, misaCompanyIds },
    });
    await this.audit.partnerChanged(tx, context, row.partner.id, before);
    const controlIds = await this.controlNotices.recordCodeChanged(tx, {
      actorId,
      changedAt: decidedAt,
      oldCode: row.oldCode,
      newCode: row.newCode,
      partnerName: row.partner.name,
      companyName: row.approverCompany.name,
    });
    const misaIds = await this.misaReminders.recordCodeChange(tx, {
      changeId: row.id,
      companyIds: misaCompanyIds,
      oldCode: row.oldCode,
      newCode: row.newCode,
      submittedById: row.submittedById,
    });
    return [...controlIds, ...misaIds];
  }

  /**
   * The partner's request that waits, when it is the one sent now by the same person: pressed twice,
   * it is sent once (mục 6). `null`: none waits. Any other one waiting refuses.
   */
  private async findSentAlready(
    client: TClient,
    partnerId: string,
    request: { submittedById: string; newCode: string; reason: string },
  ): Promise<string | null> {
    const waiting = await client.partnerCodeChange.findFirst({
      where: { partnerId, status: Pending },
      select: { id: true, submittedById: true, newCode: true, reason: true },
    });
    if (waiting && !isAlreadySaved(waiting, request)) {
      throw pendingError();
    }
    return waiting && waiting.id;
  }

  /** Whether the caller took this very decision already: sent again, it changes nothing. */
  private async isDecisionTaken(
    client: TClient,
    decision: Prisma.PartnerCodeChangeApprovalWhereInput,
  ): Promise<boolean> {
    return (await client.partnerCodeChangeApproval.count({ where: decision })) > 0;
  }

  private async present(row: TCodeChangeRow, viewer: IAuthUser): Promise<IPartnerCodeChangeView> {
    return presentCodeChange(row, viewer.id, await this.loadDeciders(this.prisma));
  }

  /** Every company, and every holder of the roles of the steps who is active (FIN-01 QT-10 b, c). */
  async loadDeciders(client: TClient): Promise<IDecidersContext> {
    const companies = await client.company.findMany({
      select: { id: true, code: true, name: true, status: true, parentCompanyId: true },
      orderBy: { code: 'asc' },
    });
    const holders = await client.userCompanyRole.findMany({
      where: {
        role: { in: [...PARTNER_CODE_CHANGE_STEP_ROLES] },
        user: ACTIVE_USER_WHERE,
      },
      select: { userId: true, companyId: true, role: true },
    });
    const byId = new Map(companies.map((company) => [company.id, company]));
    return {
      deciders: {
        holders: holders.flatMap(({ userId, companyId, role }) =>
          isCodeChangeStepRole(role) ? [{ userId, companyId, role }] : [],
        ),
        // By code, as read: the order of the companies after the root one.
        fallbackCompanyIds: toFallbackOrder(
          companies.map(({ id, status, parentCompanyId }) => ({
            id,
            isRoot: parentCompanyId === null,
            isActive: status === ECompanyStatus.Active,
          })),
        ),
      },
      companyOf: (companyId: string): ICodedRef => {
        const company = byId.get(companyId);
        // Companies are never deleted, and every one was just read.
        if (!company) {
          throw new Error(`Company ${companyId} named by a code change request does not exist`);
        }
        return { id: company.id, code: company.code, name: company.name };
      },
      companies: byId,
    };
  }

  private async rolesAt(
    client: TClient,
    userId: string,
    companyId: string,
  ): Promise<ECompanyRole[]> {
    const roles = await client.userCompanyRole.findMany({
      where: { userId, companyId },
      select: { role: true },
      orderBy: { role: 'asc' },
    });
    return roles.map(({ role }) => role);
  }

  private async assertCompanyActive(tx: TClient, companyId: string): Promise<void> {
    const company = await tx.company.findUnique({
      where: { id: companyId },
      select: { status: true },
    });
    if (!company) {
      throw new NotFoundException('Company not found');
    }
    if (company.status !== ECompanyStatus.Active) {
      throw companyInactiveError();
    }
  }
}
