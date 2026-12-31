import {
  composePermissionCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECompanyRole,
  EPermissionAction,
  IAuditRecordHistory,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { IHistoryTarget, resolveHistoryTarget } from './audit-record-history.rules';
import { findSubjectLabel, subjectExists } from './audit-subject.lookup';
import { AuditRecordHistoryQueryDto } from './dto/audit-record-history-query.dto';
import { IHistoryViewer, RecordHistoryService, THistorySubject } from './record-history.service';

const VIEW_FIN21 = composePermissionCode(EAuditModule.Fin21, EPermissionAction.View);

/**
 * "Xem lịch sử bản ghi" of the access log (FIN-21 UC-02 step 6, UC-03): the history of the record
 * of a line, for whoever holds the View cell of FIN-21, which the route has asked for. Only the
 * lines of the companies where they hold it, and the shared ones, are read; the values of each
 * milestone still follow the cell of its own module (UC-03 E3).
 */
@Injectable()
export class AuditRecordHistoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissions: PermissionsService,
    private readonly history: RecordHistoryService,
  ) {}

  async findPage(user: IAuthUser, query: AuditRecordHistoryQueryDto): Promise<IAuditRecordHistory> {
    const held = await this.permissions.findCompaniesWithCell(this.prisma, [user.id], VIEW_FIN21);
    const viewer = {
      userId: user.id,
      workingCompanyId: user.activeCompanyId,
      lineCompanyIds: [...(held.get(user.id) ?? [])],
    };
    const target = await this.findTarget(query, viewer.lineCompanyIds);
    const { items, meta } = await this.history.findPage(
      this.toSubject(target, viewer.lineCompanyIds),
      query,
      viewer,
    );
    return {
      ...target,
      ...(await this.describe(target, viewer, meta.total > 0)),
      items,
      meta,
    };
  }

  /**
   * A file of evidence is part of the company its lines are written at. Only a line the viewer may
   * read tells which: a file of another company is answered like one that never was.
   */
  private async findTarget(
    { objectType, objectId }: IHistoryTarget,
    lineCompanyIds: readonly string[],
  ): Promise<IHistoryTarget> {
    // The query holds more than the record: only its kind and id go on to the answer.
    const asked = { objectType, objectId };
    if (objectType === EAuditObjectType.CompanyDualRoleEvidence) {
      const line = await this.prisma.auditLog.findFirst({
        where: { ...asked, companyId: { in: [...lineCompanyIds] } },
        select: { companyId: true },
      });
      return line?.companyId
        ? { objectType: EAuditObjectType.Company, objectId: line.companyId }
        : asked;
    }
    // A key that names no record has no line: the answer is the one of a record nobody wrote of.
    return resolveHistoryTarget(asked) ?? asked;
  }

  private toSubject(
    { objectType, objectId }: IHistoryTarget,
    viewedCompanyIds: readonly string[],
  ): THistorySubject {
    switch (objectType) {
      case EAuditObjectType.User:
        // Opened from the log, the roles show where the log itself shows (decided by the owner on
        // 31/12/2026, issue #139): their values still need the View cell of FIN-01.
        return { objectType, id: objectId, viewedCompanyIds };
      case EAuditObjectType.Role:
        return { objectType, id: objectId as ECompanyRole };
      default:
        return { objectType, id: objectId } as THistorySubject;
    }
  }

  /**
   * The name of the record and whether it is gone. A record none of whose lines the viewer may
   * read is told like one that never was: nothing says which of the two it is.
   */
  private async describe(
    target: IHistoryTarget,
    viewer: IHistoryViewer,
    hasMilestones: boolean,
  ): Promise<Pick<IAuditRecordHistory, 'objectLabel' | 'isDeleted'>> {
    const { objectType, objectId } = target;
    const lastLabel = await this.history.findLastLabel(target, viewer);
    // Milestones of its parts alone are enough to know the record: a role held at their company.
    if (lastLabel === undefined && !hasMilestones) {
      return { objectLabel: null, isDeleted: false };
    }
    if ((await subjectExists(this.prisma, objectType, objectId)) === false) {
      return { objectLabel: lastLabel ?? null, isDeleted: true };
    }
    const label = await findSubjectLabel(this.prisma, {
      action: EAuditAction.Update,
      objectType,
      objectId,
    });
    return { objectLabel: label ?? lastLabel ?? null, isDeleted: false };
  }
}
