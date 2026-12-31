import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EStoredFilePurpose,
  IAccountingRegulation,
  IRegulationInput,
  IUpdateRegulationInput,
} from '@finny/shared';
import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, ReplacedFileOwnerType } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { fieldError, fieldsRejected } from '../../common/exceptions/fields-rejected';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { calendarDateOf, columnOfCalendarDate } from '../../common/rules/calendar';
import { diffFields } from '../../common/rules/diff-fields';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { IStoredFileOwner, UploadedFilesService } from '../../storage/uploaded-files.service';
import {
  IVersionedRecord,
  readLoggedText,
  RecordVersionsService,
} from '../access-control/record-versions.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { AuditLogService, IAuditEntry } from '../audit-log/audit-log.service';
import { RegulationReadsService } from './regulation-reads.service';
import {
  findRegulationDeleteConflict,
  findRegulationFieldErrors,
  findRegulationLockedChange,
} from './regulation.rules';
import { fieldsOfRegulation, toRegulationView, TRegulationRow } from './regulation.view';

type TClient = Prisma.TransactionClient;

const conflict = (code: EApiErrorCode, message: string, mentions: string[] = []): AppException =>
  new AppException(HttpStatus.CONFLICT, code, message, { mentions });

const notFound = (): NotFoundException => new NotFoundException('Regulation not found');

const entry = (
  action: EAuditAction,
  row: { id: string; companyId: string },
  before: Record<string, unknown> | null,
  after: Record<string, unknown> | null,
): IAuditEntry => ({
  action,
  module: EAuditModule.Fin02,
  objectType: EAuditObjectType.AccountingRegulation,
  objectId: row.id,
  companyId: row.companyId,
  before,
  after,
});

/** What a save writes to the columns (Bảng 4.7a). */
const columnsOf = (input: IRegulationInput) => ({
  documentNo: input.documentNo.trim(),
  issuedOn: columnOfCalendarDate(input.issuedOn),
  appliesFrom: columnOfCalendarDate(input.appliesFrom),
  topic: input.topic,
  content: input.content.trim(),
  signedFileId: input.signedFileId,
});

/** As the log names it. */
const versionOf = (row: TRegulationRow): IVersionedRecord => ({
  objectType: EAuditObjectType.AccountingRegulation,
  objectId: row.id,
  companyId: row.companyId,
  names: [row.documentNo],
  updatedAt: row.updatedAt,
});

/**
 * Quy chế bước 2: only a file this user uploaded at the working company for a regulation is taken
 * (FIN-13 model, FIN-21 QT-22).
 */
const fileOwnerOf = (user: IAuthUser, companyId: string): IStoredFileOwner => ({
  uploadedById: user.id,
  companyId,
  purpose: EStoredFilePurpose.AccountingRegulation,
});

/** Thêm, sửa, xóa quy chế (UC 4.7 Quy chế bước 2, 3). */
@Injectable()
export class RegulationWritesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly files: UploadedFilesService,
    private readonly auditLog: AuditLogService,
    private readonly reads: RegulationReadsService,
    private readonly versions: RecordVersionsService,
  ) {}

  /** 3a is the unique index on (company, number), so two parallel saves keep one (E06). */
  async create(
    user: IAuthUser,
    input: IRegulationInput,
    context: IAuditContext,
  ): Promise<IAccountingRegulation> {
    const companyId = workingCompanyOf(user);
    this.assertFields(input);
    return this.withNumberTaken(companyId, input.documentNo, () =>
      this.prisma.serializable(async (tx) => {
        await this.attachFile(tx, input.signedFileId, fileOwnerOf(user, companyId));
        const columns = columnsOf(input);
        const row = await tx.accountingRegulation.create({
          data: { companyId, ...columns },
          select: { id: true, companyId: true },
        });
        await this.auditLog.record(tx, context, entry(EAuditAction.Create, row, null, columns));
        return this.reads.findView(tx, companyId, row.id);
      }),
    );
  }

  /**
   * Quy chế bước 3: a referenced regulation keeps its number, topic and start date; a new file
   * keeps the old one as "Đã thay". Its edit is marked for the exception report (QT-85). One made
   * on an old reading, or sent again, takes no file.
   */
  async update(
    user: IAuthUser,
    id: string,
    { expectedUpdatedAt, ...input }: IUpdateRegulationInput,
    context: IAuditContext,
  ): Promise<IAccountingRegulation> {
    const companyId = workingCompanyOf(user);
    this.assertFields(input);
    return this.withNumberTaken(companyId, input.documentNo, () =>
      this.prisma.serializable(async (tx) => {
        const row = await this.reads.findRowIfAny(tx, companyId, id);
        if (!row) {
          await this.settleMissing(tx, companyId, id, context, false);
          throw notFound();
        }
        const columns = columnsOf(input);
        const { before, after } = diffFields(
          { ...fieldsOfRegulation(row), signedFileId: row.signedFileId },
          { ...columns, issuedOn: input.issuedOn, appliesFrom: input.appliesFrom },
        );
        const isSame = Object.keys(after).length === 0;
        if (
          (await this.versions.assertFresh(
            tx,
            versionOf(row),
            expectedUpdatedAt,
            context,
            isSame,
          )) === 'repeat'
        ) {
          return toRegulationView(row);
        }
        const references = await this.reads.findReferences(tx, id);
        const isReferenced = references.policyCount > 0 || references.accountCodes.length > 0;
        const locked = findRegulationLockedChange(fieldsOfRegulation(row), isReferenced, input);
        if (locked) {
          throw conflict(locked, 'A referenced regulation keeps its number, topic and start');
        }
        if (input.signedFileId !== row.signedFileId) {
          await this.replaceFile(
            tx,
            id,
            row.signedFileId,
            input.signedFileId,
            fileOwnerOf(user, companyId),
          );
        }
        await tx.accountingRegulation.update({ where: { id }, data: columns });
        await this.auditLog.record(
          tx,
          context,
          entry(EAuditAction.Update, row, before, { ...after, isReferenced }),
        );
        return this.reads.findView(tx, companyId, id);
      }),
    );
  }

  /** 3b (QT-34 b), issue #27: a regulation something points at stays. */
  async remove(
    user: IAuthUser,
    id: string,
    expectedUpdatedAt: string,
    context: IAuditContext,
  ): Promise<void> {
    const companyId = workingCompanyOf(user);
    await this.prisma.serializable(async (tx) => {
      const row = await this.reads.findRowIfAny(tx, companyId, id);
      if (!row) {
        if (await this.settleMissing(tx, companyId, id, context, true)) {
          return;
        }
        throw notFound();
      }
      await this.versions.assertFresh(tx, versionOf(row), expectedUpdatedAt, context, false);
      const refusal = findRegulationDeleteConflict(
        row.documentNo,
        await this.reads.findReferences(tx, id),
      );
      if (refusal) {
        throw conflict(refusal.code, 'The regulation is referenced', refusal.mentions);
      }
      await tx.accountingRegulation.delete({ where: { id } });
      await this.auditLog.record(
        tx,
        context,
        entry(EAuditAction.Delete, row, { documentNo: row.documentNo }, null),
      );
    });
  }

  /** A regulation not there: who deleted it, or that the caller did already. */
  private settleMissing(
    tx: TClient,
    companyId: string,
    id: string,
    context: IAuditContext,
    isDelete: boolean,
  ): Promise<'repeat' | null> {
    return this.versions.settleMissing(
      tx,
      { objectType: EAuditObjectType.AccountingRegulation, objectId: id, companyId },
      context,
      { isDelete, namesOf: (removal) => [readLoggedText(removal, 'documentNo')] },
    );
  }

  private assertFields(input: IRegulationInput): void {
    const errors = findRegulationFieldErrors(input, calendarDateOf(new Date()));
    if (errors.length > 0) {
      throw fieldsRejected(errors);
    }
  }

  /** 3a names the number and the company (MSG-CHUNG-24). */
  private async withNumberTaken<T>(
    companyId: string,
    documentNo: string,
    save: () => Promise<T>,
  ): Promise<T> {
    try {
      return await save();
    } catch (error) {
      if (isUniqueViolation(error)) {
        const company = await this.prisma.company.findUniqueOrThrow({
          where: { id: companyId },
          select: { name: true },
        });
        throw fieldsRejected([
          fieldError('documentNo', EApiErrorCode.RegulationDocumentNoTaken, [
            documentNo.trim(),
            company.name,
          ]),
        ]);
      }
      throw error;
    }
  }

  private async attachFile(
    tx: TClient,
    fileId: string | null,
    owner: IStoredFileOwner,
  ): Promise<void> {
    if (fileId && !(await this.files.attach(tx, [fileId], owner))) {
      throw conflict(EApiErrorCode.RegulationFileNotAttachable, 'The file cannot be attached');
    }
  }

  private async replaceFile(
    tx: TClient,
    id: string,
    oldFileId: string | null,
    newFileId: string | null,
    owner: IStoredFileOwner,
  ): Promise<void> {
    await this.attachFile(tx, newFileId, owner);
    if (oldFileId) {
      await tx.replacedFile.create({
        data: {
          ownerType: ReplacedFileOwnerType.REGULATION,
          ownerId: id,
          fileId: oldFileId,
          replacedById: owner.uploadedById,
        },
      });
    }
  }
}
