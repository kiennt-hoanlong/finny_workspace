import { isDeepStrictEqual } from 'node:util';
import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EMisaEntryAction,
  IEditMisaEntryInput,
  IMisaEntryDetail,
  IMisaEntryRead,
  IMisaEntryTaken,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { isSameContent } from './journal-entry-checksum.rules';
import { journalEntryErrors } from './journal-entry.errors';
import { LedgerWriteService } from './ledger-write.service';
import { MisaVersionChangesService } from './misa-version-changes.service';
import {
  composeMisaSnapshot,
  IMisaTarget,
  MISA_SAVED_SELECT,
  REOPENED,
  TMisaSavedRow,
  toMisaFiles,
  toMisaSavedEntry,
} from './misa-version-content';
import { MisaVersionEditService } from './misa-version-edit.service';
import { MisaVersionReadService } from './misa-version-read.service';
import { originalChangesOf } from './misa-version.rules';

type TTx = Prisma.TransactionClient;

/** An entry that follows its original has no content of its own (CHECK of the table). */
const NO_CONTENT = {
  isEdited: false,
  editedById: null,
  editedAt: null,
  postingDate: null,
  periodId: null,
  documentDate: null,
  documentTypeId: null,
  documentNumber: null,
  description: null,
  currencyCode: null,
  inputMode: null,
  totalAmount: null,
} as const;

/**
 * "Sửa", "Giữ bản đã sửa" and "Lấy theo version gốc" (UC 4.18, 4.20). The row of the original is
 * held, as an amendment holds it: of two writes to one entry the second sees the first. The
 * original keeps its content, its balances and its checksum; a locked period does not matter.
 */
@Injectable()
export class MisaVersionWriteService {
  constructor(
    private readonly ledger: LedgerWriteService,
    private readonly edits: MisaVersionEditService,
    private readonly changes: MisaVersionChangesService,
    private readonly reads: MisaVersionReadService,
  ) {}

  /** UC 4.18 bước 3 to 5. */
  async edit(
    user: IAuthUser,
    id: string,
    input: IEditMisaEntryInput,
    audit: IAuditContext,
  ): Promise<IMisaEntryDetail> {
    await this.reads.assertSeesEveryLine(user, id);
    await this.write(user, id, EMisaEntryAction.Edit, input, audit, (tx, target) =>
      this.edits.replaceContent(tx, target, input.entry),
    );
    return this.reads.readDetail(user, id);
  }

  /** UC 4.20 bước 3: the content edited here goes on, the change of the original is seen. */
  async keep(
    user: IAuthUser,
    id: string,
    read: IMisaEntryRead,
    audit: IAuditContext,
  ): Promise<IMisaEntryDetail> {
    await this.write(user, id, EMisaEntryAction.Keep, read, audit, async (tx, { row }) => {
      await tx.misaVersionEntry.update({
        where: { journalEntryId: id },
        data: {
          ...REOPENED,
          originalChanges: originalChangesOf(row),
          version: { increment: 1 },
        },
      });
    });
    return this.reads.readDetail(user, id);
  }

  /** UC 4.18, 4.20: the entry follows its original again, out of the version if cancelled. */
  async takeOriginal(
    user: IAuthUser,
    id: string,
    read: IMisaEntryRead,
    audit: IAuditContext,
  ): Promise<IMisaEntryTaken> {
    await this.write(user, id, EMisaEntryAction.TakeOriginal, read, audit, async (tx, { row }) => {
      await tx.misaVersionLine.deleteMany({ where: { journalEntryId: id } });
      await tx.misaVersionAttachment.deleteMany({ where: { journalEntryId: id } });
      await tx.misaVersionEntry.update({
        where: { journalEntryId: id },
        data: {
          ...REOPENED,
          ...NO_CONTENT,
          originalChanges: originalChangesOf(row),
          version: { increment: 1 },
        },
      });
    });
    const { detail } = await this.reads.findDetail(user, id);
    return { detail };
  }

  /** One write to one entry: held, checked against the page it comes from, then logged. */
  private async write(
    user: IAuthUser,
    id: string,
    action: EMisaEntryAction,
    { version, originalChanges }: IMisaEntryRead,
    audit: IAuditContext,
    change: (tx: TTx, target: IMisaTarget) => Promise<void>,
  ): Promise<void> {
    const companyId = workingCompanyOf(user);
    // Not the books: no amount of theirs moves, and no number is given.
    await this.ledger.run(companyId, { audit, holdBooks: false }, async (tx) => {
      await this.ledger.lockEntries(tx, companyId, [id]);
      const row = await this.readRow(tx, companyId, id);
      if (row === null || row.entryNumber === null) {
        throw journalEntryErrors.notFound();
      }
      const actor = { companyId, actorId: user.id, at: new Date() };
      await this.changes.assertCurrent(tx, row, row.entryNumber, {
        action,
        read: { version, originalChanges },
        actorId: actor.actorId,
      });
      await change(tx, { row, actor });
      return { result: null, auditEntries: [await this.finish(tx, action, row)] };
    });
  }

  /** What the write came to: refused when it changed nothing, else marked and logged. */
  private async finish(
    tx: TTx,
    action: EMisaEntryAction,
    row: TMisaSavedRow,
  ): Promise<IAuditEntry> {
    const { id, companyId } = row;
    const written = await this.readRow(tx, companyId, id);
    if (written === null) {
      throw new Error(`The entry ${id} held for a write to the MISA version is gone`);
    }
    const [before, after] = [toMisaSavedEntry(row), toMisaSavedEntry(written)];
    const isChanged =
      !isSameContent(before, after) || !isDeepStrictEqual(toMisaFiles(before), toMisaFiles(after));
    if (action === EMisaEntryAction.Edit && !isChanged) {
      throw journalEntryErrors.noChange();
    }
    return {
      action: EAuditAction.Update,
      objectType: EAuditObjectType.MisaVersionEntry,
      module: EAuditModule.Fin13,
      objectId: id,
      companyId,
      before: composeMisaSnapshot(before),
      after: {
        step: action,
        originalChanges: originalChangesOf(row),
        needsMisaReexport: isChanged && (await this.markForReexport(tx, row)),
        ...composeMisaSnapshot(after),
      },
    };
  }

  /** "Cần xuất lại" (UC 4.18 bước 5), once the entry was in an export. */
  private async markForReexport(tx: TTx, { id, updatedAt }: TMisaSavedRow): Promise<boolean> {
    if ((await tx.misaExportEntry.count({ where: { journalEntryId: id } })) === 0) {
      return false;
    }
    // The mark is all that moves of the original: not the moment it was last amended.
    await tx.journalEntry.update({
      where: { id },
      data: { needsMisaReexport: true, updatedAt },
      select: { id: true },
    });
    return true;
  }

  private readRow(tx: TTx, companyId: string, id: string): Promise<TMisaSavedRow | null> {
    return tx.journalEntry.findFirst({ where: { id, companyId }, select: MISA_SAVED_SELECT });
  }
}
