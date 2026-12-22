import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  EProjectStatus,
  IProject,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { isForeignKeyViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { projectConflictError, refuseProjectChange } from './project-errors';
import { findProjectRow, ProjectReadsService } from './project-reads.service';
import { composeProjectEntry, projectValuesOfRow } from './project-writes.service';
import { findProjectDeleteConflict, projectStatusChanged } from './project.rules';
import { toProjectFacts } from './project.view';

const { InProgress, Closed } = EProjectStatus;

/**
 * "Đóng dự án", "Dùng lại" (4.15 bước 4) and "Xóa" (bước 5) of the working company. A status
 * moves with one conditional update, so a second click changes nothing (QT-93 e, E22).
 */
@Injectable()
export class ProjectStatusService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditLogService,
    private readonly reads: ProjectReadsService,
  ) {}

  close(user: IAuthUser, id: string, context: IAuditContext): Promise<IProject> {
    return this.move(user, id, InProgress, Closed, context);
  }

  /** No question first (issue #44). */
  reopen(user: IAuthUser, id: string, context: IAuditContext): Promise<IProject> {
    return this.move(user, id, Closed, InProgress, context);
  }

  /** 5, 5a: the sub items go with it; a journal line written in between is settled by its key (E21). */
  async remove(user: IAuthUser, id: string, context: IAuditContext): Promise<void> {
    const companyId = workingCompanyOf(user);
    try {
      await this.prisma.serializable(async (tx) => {
        const row = await findProjectRow(tx, companyId, id);
        refuseProjectChange(findProjectDeleteConflict(toProjectFacts(row)));
        // The sub items go by cascade: the one line of the delete names them (no line of their own).
        const subItems = await tx.projectSubItem.findMany({
          where: { projectId: id },
          orderBy: { code: 'asc' },
          select: { id: true, code: true, name: true, costTypeId: true, status: true },
        });
        await tx.project.delete({ where: { id } });
        await this.auditLog.record(
          tx,
          context,
          composeProjectEntry(
            EAuditAction.Delete,
            EAuditObjectType.Project,
            { id, companyId },
            { ...projectValuesOfRow(row), subItems },
            null,
          ),
        );
      });
    } catch (error) {
      if (isForeignKeyViolation(error, 'journal_entry_lines_project')) {
        throw projectConflictError({ code: EApiErrorCode.ProjectInUse, mentions: [] });
      }
      throw error;
    }
  }

  /**
   * Serializable like the writes of sub items, which read the status: a sub item is never added
   * under a project closed at the same time (E20).
   */
  private async move(
    user: IAuthUser,
    id: string,
    from: EProjectStatus,
    to: EProjectStatus,
    context: IAuditContext,
  ): Promise<IProject> {
    const companyId = workingCompanyOf(user);
    await this.prisma.serializable(async (tx) => {
      const row = await findProjectRow(tx, companyId, id);
      const { count } = await tx.project.updateMany({
        where: { id, companyId, status: from },
        data: { status: to },
      });
      if (count === 0) {
        throw projectConflictError(projectStatusChanged(toProjectFacts(row)));
      }
      await this.auditLog.record(
        tx,
        context,
        composeProjectEntry(
          EAuditAction.Update,
          EAuditObjectType.Project,
          { id, companyId },
          { status: from },
          { status: to },
        ),
      );
    });
    return this.reads.findProject(companyId, id);
  }
}
