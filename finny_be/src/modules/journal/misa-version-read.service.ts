import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  ECompanyStatus,
  EMisaEntryAction,
  EPermissionAction,
  IJournalEntryDetail,
  IMisaEntryDetail,
  IMisaEntryHistoryLine,
} from '@finny/shared';
import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import {
  holdsJournalCell,
  IJournalAccess,
  JournalAccessService,
  seesPayroll,
} from './journal-access.service';
import { JournalEntryReadService } from './journal-entry-read.service';
import { journalEntryErrors } from './journal-entry.errors';
import { toJournalEntryView } from './journal-entry.view';
import { MISA_DETAIL_SELECT, TMisaDetailRow, toMisaDetailRow } from './misa-version-content';
import { misaVersionErrors } from './misa-version.errors';
import {
  composeMisaActions,
  composeMisaStanding,
  isInMisaVersion,
  originalChangesOf,
  readMisaMarks,
} from './misa-version.rules';

const STEPS: readonly EMisaEntryAction[] = Object.values(EMisaEntryAction);

/** The `step` a line of the audit log keeps of a change made in the MISA version. */
const readStep = (after: Prisma.JsonValue | null): EMisaEntryAction | undefined => {
  if (after === null || typeof after !== 'object' || Array.isArray(after)) {
    return undefined;
  }
  return STEPS.find((step) => step === after.step);
};

const isPayHidden = ({ lines }: Pick<IJournalEntryDetail, 'lines'>): boolean =>
  lines.some(({ payrollMasked }) => payrollMasked);

/** An entry of the working company in the MISA version of the books, as the API shows it. */
@Injectable()
export class MisaVersionReadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: JournalAccessService,
    private readonly entries: JournalEntryReadService,
  ) {}

  /** UC 4.18 bước 2, UC 4.20 bước 2. */
  async readDetail(user: IAuthUser, id: string): Promise<IMisaEntryDetail> {
    const { entryNumber, detail } = await this.findDetail(user, id);
    if (detail === null) {
      throw misaVersionErrors.notFound(entryNumber);
    }
    return detail;
  }

  /** `detail` is `null` once the entry left the version with its cancelled original. */
  async findDetail(
    user: IAuthUser,
    id: string,
  ): Promise<{ entryNumber: string; detail: IMisaEntryDetail | null }> {
    const companyId = workingCompanyOf(user);
    const [[row], access] = await Promise.all([
      // One snapshot: the header, the lines and the files of one and the same content.
      this.prisma.$transaction(
        [
          this.prisma.journalEntry.findFirst({
            where: { id, companyId },
            select: MISA_DETAIL_SELECT,
          }),
        ],
        { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
      ),
      this.access.read(user.id, companyId),
    ]);
    // A draft is not on the books yet, in either version.
    if (!row || row.entryNumber === null) {
      throw journalEntryErrors.notFound();
    }
    return {
      entryNumber: row.entryNumber,
      detail: isInMisaVersion(row, row.misaVersion) ? await this.composeDetail(row, access) : null,
    };
  }

  /** Refuses the edit of whoever would put a total in place of the lines hidden from them. */
  async assertSeesEveryLine(user: IAuthUser, id: string): Promise<void> {
    const { detail } = await this.findDetail(user, id);
    if (detail !== null && isPayHidden(detail.entry)) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        EApiErrorCode.PermissionDenied,
        'The entry has lines you may not see',
      );
    }
  }

  /** What was done to the entry in this version, newest first. */
  async readHistory(user: IAuthUser, id: string): Promise<IMisaEntryHistoryLine[]> {
    const companyId = workingCompanyOf(user);
    const entry = await this.prisma.journalEntry.findFirst({
      where: { id, companyId, entryNumber: { not: null } },
      select: { id: true },
    });
    if (entry === null) {
      throw journalEntryErrors.notFound();
    }
    const lines = await this.prisma.auditLog.findMany({
      where: {
        objectType: EAuditObjectType.MisaVersionEntry,
        objectId: entry.id,
        companyId,
        action: EAuditAction.Update,
      },
      orderBy: { seq: 'desc' },
      select: {
        seq: true,
        occurredAt: true,
        after: true,
        actor: { select: { id: true, name: true } },
      },
    });
    return lines.flatMap(({ seq, occurredAt, after, actor }) => {
      const action = readStep(after);
      return action === undefined
        ? []
        : [
            {
              id: String(seq),
              action,
              actor: actor === null ? null : { id: actor.id, name: actor.name },
              at: occurredAt.toISOString(),
            },
          ];
    });
  }

  private async composeDetail(
    row: TMisaDetailRow,
    access: IJournalAccess,
  ): Promise<IMisaEntryDetail> {
    const { misaVersion, status, company } = row;
    const marks = readMisaMarks(row, misaVersion);
    const shown = await this.entries.composeDetail(toMisaDetailRow(row), access);
    return {
      version: misaVersion?.version ?? 0,
      originalChanges: originalChangesOf(row),
      entry: { ...shown, allowedActions: [] },
      standing: composeMisaStanding(marks),
      original: marks.isOriginalChanged
        ? toJournalEntryView(row, { canSeePayroll: seesPayroll(access) })
        : null,
      allowedActions: composeMisaActions({
        marks,
        status,
        canWrite:
          company.status === ECompanyStatus.Active &&
          holdsJournalCell(access, EPermissionAction.AmendPosted),
        isPayHidden: isPayHidden(shown),
      }),
    };
  }
}
