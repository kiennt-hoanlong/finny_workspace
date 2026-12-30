import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditRejectionReason,
  ECompanyStatus,
  ICompanyDetail,
} from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { fieldsRejected } from '../../common/exceptions/fields-rejected';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { displayCompanyName } from '../../common/rules/company-name';
import { PrismaService } from '../../database/prisma.service';
import { RecordVersionsService, TWriteVerdict } from '../access-control/record-versions.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import {
  ECompanyOfficer,
  ENotificationKind,
  TOfficerChange,
} from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { UsersService } from '../users/users.service';
import { composeCompanyEntry, composeCompanyRecord } from './company-audit';
import {
  checkChiefAccountant,
  checkLegalRepresentative,
  checkNoAccountantCustodians,
  checkNoDualRoleHolders,
  checkParent,
  checkTaxCodeFree,
  sortByField,
} from './company-checks';
import { CompanyDirectoryService } from './company-directory.service';
import { CompanyEvidenceUploadsService } from './company-evidence-uploads.service';
import { checkEvidenceMarked } from './company-evidence.rules';
import {
  IWriter,
  orCompanyTaken,
  STORED_SELECT,
  toAuditValues,
  toStoredRatio,
  TStored,
} from './company-store';
import { companyRefusal } from './company.errors';
import { checkCompanyFields, findChangedCompanyFields, TCompanyEditKey } from './company.rules';
import { UpdateCompanyDto } from './dto/update-company.dto';

const CURRENT_SELECT = {
  ...STORED_SELECT,
  code: true,
  updatedAt: true,
  chiefAccountant: { select: { name: true } },
  legalRep: { select: { name: true } },
} as const satisfies Prisma.CompanySelect;

type TCurrent = Prisma.CompanyGetPayload<{ select: typeof CURRENT_SELECT }>;

/** The columns an edit writes, by the key of the form that sets them. */
const COLUMN_OF: Readonly<Record<TCompanyEditKey, keyof TStored>> = {
  name: 'name',
  shortName: 'shortName',
  taxCode: 'taxCode',
  address: 'address',
  isDualRoleAllowed: 'allowDualRoles',
  parentId: 'parentCompanyId',
  ownershipRatio: 'ownershipRatio',
  chiefAccountantId: 'chiefAccountantId',
  legalRepresentativeId: 'legalRepId',
};

const pickColumns = (
  company: Partial<TStored>,
  columns: readonly (keyof TStored)[],
): Partial<TStored> => Object.fromEntries(columns.map((column) => [column, company[column]]));

const isDualRoleHoldersRefusal = (error: unknown): boolean =>
  error instanceof AppException &&
  (error.fieldErrors ?? []).some(({ code }) => code === EApiErrorCode.DualRoleHoldersRemain);

/**
 * Editing a company (FIN-01 UC 4.6, sequence diagram 14, Sửa). The form is checked against the
 * company as stored and written in one serializable transaction, with its audit line and notices;
 * mails leave after it. Every broken field is answered at once (`FIELDS_REJECTED`).
 */
@Injectable()
export class CompanyEditsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    private readonly directory: CompanyDirectoryService,
    private readonly notifications: NotificationsService,
    private readonly controlRecipients: ControlRecipientsService,
    private readonly auditLog: AuditLogService,
    private readonly evidences: CompanyEvidenceUploadsService,
    private readonly versions: RecordVersionsService,
  ) {}

  /**
   * Edit flow: the form as it was opened (`updatedAt`) of an active company (S1e); only the fields
   * whose value changed are checked (S1d). A refusal of S1c is logged (QT-34 h).
   */
  async update(
    user: IAuthUser,
    id: string,
    dto: UpdateCompanyDto,
    { audit, path }: { audit: IAuditContext; path: string },
  ): Promise<ICompanyDetail> {
    const writer = { user, audit, actor: (await this.users.findOne(user.id)).name };
    try {
      const noticeIds = await orCompanyTaken(
        this.prisma,
        () => this.prisma.serializable((tx) => this.updateIn(tx, id, dto, writer)),
        { taxCode: dto.taxCode },
      );
      this.notifications.dispatchAll(noticeIds);
    } catch (error) {
      if (isDualRoleHoldersRefusal(error)) {
        await this.auditLog.recordRejection(audit, {
          path,
          attempted: 'turn dual roles off while someone holds a pair of roles they allow',
          reason: EAuditRejectionReason.DualRolesNotAllowed,
          module: EAuditModule.Fin01,
          objectType: EAuditObjectType.Company,
          objectId: id,
          companyId: id,
        });
      }
      throw error;
    }
    return this.directory.findOne(user, id);
  }

  private async updateIn(
    tx: Prisma.TransactionClient,
    id: string,
    dto: UpdateCompanyDto,
    writer: IWriter,
  ): Promise<string[]> {
    const current = await tx.company.findUnique({ where: { id }, select: CURRENT_SELECT });
    if (!current) {
      throw new NotFoundException('Company not found');
    }
    if (current.status === ECompanyStatus.Inactive) {
      throw companyRefusal.inactive();
    }
    if ((await this.checkVersion(tx, id, current, dto, writer.audit)) === 'repeat') {
      return [];
    }
    const evidenceErrors = checkEvidenceMarked(dto);
    if (evidenceErrors.length > 0) {
      throw fieldsRejected(evidenceErrors);
    }
    const changed = findChangedCompanyFields(current, dto);
    const noticeIds =
      changed.size > 0 ? await this.saveFields(tx, id, { current, dto, changed, writer }) : [];
    if (!dto.evidenceFileId) {
      return noticeIds;
    }
    const { fileName } = await this.evidences.attach(tx, id, dto.evidenceFileId, writer);
    // The notice about the mark covers the file that came with it: one save, one notice.
    return changed.has('isDualRoleAllowed')
      ? noticeIds
      : [
          ...noticeIds,
          ...(await this.evidences.recordNotice(tx, id, {
            actor: writer.actor,
            companyName: displayCompanyName(dto),
            fileName,
          })),
        ];
  }

  /** FIN-01 mục 6 dòng 7; the evidence of a save sent again was taken by the first one. */
  private async checkVersion(
    tx: Prisma.TransactionClient,
    id: string,
    current: TCurrent,
    dto: UpdateCompanyDto,
    audit: IAuditContext,
  ): Promise<TWriteVerdict> {
    const { evidenceFileId } = dto;
    const isUnchanged = findChangedCompanyFields(current, dto).size === 0;
    const isAttached =
      !!evidenceFileId && (await this.evidences.isAttachedByCaller(tx, id, evidenceFileId, audit));
    // A file alone does not touch the company, so its version cannot tell.
    if (isUnchanged && isAttached) {
      return 'repeat';
    }
    return this.versions.assertFresh(
      tx,
      composeCompanyRecord({ ...current, id }),
      dto.updatedAt,
      audit,
      isUnchanged && !evidenceFileId,
    );
  }

  /** Writes the changed fields, with their audit line; answers the notices they send. */
  private async saveFields(
    tx: Prisma.TransactionClient,
    id: string,
    {
      current,
      dto,
      changed,
      writer: { actor, audit },
    }: {
      current: TCurrent;
      dto: UpdateCompanyDto;
      changed: ReadonlySet<TCompanyEditKey>;
      writer: IWriter;
    },
  ): Promise<string[]> {
    await this.assertEdit(tx, id, dto, changed, current.parentCompanyId === null);

    const after: Partial<TStored> = {
      name: dto.name,
      shortName: dto.shortName,
      taxCode: dto.taxCode,
      address: dto.address,
      parentCompanyId: dto.parentId,
      ownershipRatio: changed.has('ownershipRatio')
        ? toStoredRatio(dto.ownershipRatio)
        : current.ownershipRatio,
      chiefAccountantId: dto.chiefAccountantId,
      legalRepId: dto.legalRepresentativeId,
      allowDualRoles: dto.isDualRoleAllowed,
    };
    const { count } = await tx.company.updateMany({
      where: { id, updatedAt: current.updatedAt, status: ECompanyStatus.Active },
      data: after,
    });
    if (count === 0) {
      // Not reached by two saves at once: the serializable transaction of the later runs again.
      throw new Error('The company changed inside the transaction that read it');
    }
    const companyName = displayCompanyName(dto);
    const noticeIds = [
      ...(await this.recordOfficerNotice(tx, id, { current, dto, changed, actor, companyName })),
      ...(changed.has('isDualRoleAllowed') && dto.isDualRoleAllowed
        ? await this.recordCompanyNotice(tx, id, ENotificationKind.DualRolesAllowedControl, {
            actor,
            companyName,
            at: new Date().toISOString(),
          })
        : []),
    ];
    const columns = [...changed].map((key) => COLUMN_OF[key]);
    await this.auditLog.record(
      tx,
      audit,
      composeCompanyEntry(EAuditAction.Update, id, {
        before: toAuditValues(pickColumns(current, columns)),
        after: toAuditValues(pickColumns(after, columns)),
      }),
    );
    return noticeIds;
  }

  /** The field rules of an edit, on the changed fields only; every broken one at once. */
  private async assertEdit(
    tx: Prisma.TransactionClient,
    id: string,
    dto: UpdateCompanyDto,
    changed: ReadonlySet<TCompanyEditKey>,
    isRoot: boolean,
  ): Promise<void> {
    const errors = checkCompanyFields(
      { ...dto, isRoot },
      (key) => key !== 'code' && changed.has(key),
    );
    const isClean = (field: string): boolean => errors.every((error) => error.field !== field);
    if (changed.has('taxCode') && dto.taxCode !== null && isClean('taxCode')) {
      errors.push(...(await checkTaxCodeFree(tx, dto.taxCode, id)));
    }
    if (changed.has('parentId') && dto.parentId !== null && !isRoot) {
      errors.push(...(await checkParent(tx, id, dto.parentId)));
    }
    if (changed.has('chiefAccountantId') && dto.chiefAccountantId !== null) {
      errors.push(...(await checkChiefAccountant(tx, id, dto.chiefAccountantId)));
    }
    if (changed.has('legalRepresentativeId') && dto.legalRepresentativeId !== null) {
      errors.push(...(await checkLegalRepresentative(tx, id, dto.legalRepresentativeId)));
    }
    if (changed.has('isDualRoleAllowed') && !dto.isDualRoleAllowed) {
      errors.push(...(await checkNoDualRoleHolders(tx, id)));
      errors.push(...(await checkNoAccountantCustodians(tx, id)));
    }
    if (errors.length > 0) {
      throw fieldsRejected(sortByField(errors));
    }
  }

  /**
   * QT-38 g: one notice for a save that sets or changes the chief accountant, the legal
   * representative or both. The people just named are not told about themselves.
   */
  private async recordOfficerNotice(
    tx: Prisma.TransactionClient,
    id: string,
    {
      current,
      dto,
      changed,
      actor,
      companyName,
    }: {
      current: { chiefAccountant: { name: string } | null; legalRep: { name: string } | null };
      dto: UpdateCompanyDto;
      changed: ReadonlySet<TCompanyEditKey>;
      actor: string;
      companyName: string;
    },
  ): Promise<string[]> {
    const officers = [
      {
        key: 'chiefAccountantId',
        kind: ECompanyOfficer.ChiefAccountant,
        from: current.chiefAccountant,
        to: dto.chiefAccountantId,
      },
      {
        key: 'legalRepresentativeId',
        kind: ECompanyOfficer.LegalRepresentative,
        from: current.legalRep,
        to: dto.legalRepresentativeId,
      },
    ] as const;
    const replaced = officers.filter(({ key }) => changed.has(key));
    if (replaced.length === 0) {
      return [];
    }
    const named = replaced.flatMap(({ to }) => (to === null ? [] : [to]));
    const people = await tx.user.findMany({
      where: { id: { in: named } },
      select: { id: true, name: true },
    });
    const nameOf = (userId: string | null): string | null =>
      people.find((person) => person.id === userId)?.name ?? null;
    const changes: TOfficerChange[] = replaced.map(({ kind, from, to }) => ({
      kind,
      from: from?.name ?? null,
      to: nameOf(to),
    }));
    const recipients = await this.controlRecipients.findForCompanyChange(tx, id, named);
    return this.notifications.recordForAll(tx, recipients, {
      kind: ENotificationKind.CompanyOfficersChangedControl,
      payload: { actor, companyName, at: new Date().toISOString(), changes },
    });
  }

  /** Bảng 3.3a, dual roles allowed: the director of the company, else of the root company. */
  private async recordCompanyNotice(
    tx: Prisma.TransactionClient,
    id: string,
    kind: typeof ENotificationKind.DualRolesAllowedControl,
    payload: { actor: string; companyName: string; at: string },
  ): Promise<string[]> {
    const recipients = await this.controlRecipients.findForCompanyChange(tx, id, []);
    return this.notifications.recordForAll(tx, recipients, { kind, payload });
  }
}
