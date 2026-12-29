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
import { ProjectReadsService } from './project-reads.service';
import { ProjectVersionsService } from './project-versions.service';
import { composeProjectEntry, projectValuesOfRow } from './project-writes.service';
import { findProjectDeleteConflict } from './project.rules';
import { toProjectFacts } from './project.view';

const { InProgress, Closed } = EProjectStatus;

/**
 * "Đóng dự án", "Dùng lại" (4.15 bước 4) and "Xóa" (bước 5) of the working company. Each is made on
 * the version the caller read, and one made twice is written once (FIN-01 mục 6 dòng 7, 12).
 */
@Injectable()
export class ProjectStatusService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditLogService,
    private readonly reads: ProjectReadsService,
    private readonly versions: ProjectVersionsService,
  ) {}

  close(
    user: IAuthUser,
    id: string,
    expectedUpdatedAt: string,
    context: IAuditContext,
  ): Promise<IProject> {
    return this.move(user, id, { from: InProgress, to: Closed }, expectedUpdatedAt, context);
  }

  /** No question first (issue #44). */
  reopen(
    user: IAuthUser,
    id: string,
    expectedUpdatedAt: string,
    context: IAuditContext,
  ): Promise<IProject> {
    return this.move(user, id, { from: Closed, to: InProgress }, expectedUpdatedAt, context);
  }

  /** 5, 5a: the sub items go with it; a journal line written in between is settled by its key (E21). */
  async remove(
    user: IAuthUser,
    id: string,
    expectedUpdatedAt: string,
    context: IAuditContext,
  ): Promise<void> {
    const companyId = workingCompanyOf(user);
    try {
      await this.prisma.serializable(async (tx) => {
        const row = await this.versions.findProjectToDelete(tx, { companyId, id }, context);
        if (!row) {
          return;
        }
        await this.versions.assertProjectFresh(tx, row, expectedUpdatedAt, context);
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
    step: { from: EProjectStatus; to: EProjectStatus },
    expectedUpdatedAt: string,
    context: IAuditContext,
  ): Promise<IProject> {
    const companyId = workingCompanyOf(user);
    await this.prisma.serializable(async (tx) => {
      const row = await this.versions.findProject(tx, { companyId, id }, context);
      const verdict = await this.versions.assertProjectMove(
        tx,
        row,
        step,
        expectedUpdatedAt,
        context,
      );
      if (verdict === 'repeat') {
        return;
      }
      await tx.project.update({ where: { id }, data: { status: step.to } });
      await this.auditLog.record(
        tx,
        context,
        composeProjectEntry(
          EAuditAction.Update,
          EAuditObjectType.Project,
          { id, companyId },
          { status: step.from },
          { status: step.to },
        ),
      );
    });
    return this.reads.findProject(companyId, id);
  }
}
