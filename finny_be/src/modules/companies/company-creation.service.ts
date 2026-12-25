import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECompanyRole,
  ICompanyDetail,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { fieldsRejected } from '../../common/exceptions/fields-rejected';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { displayCompanyName } from '../../common/rules/company-name';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { ECompanyOfficer, ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { UsersService } from '../users/users.service';
import { composeCompanyEntry } from './company-audit';
import {
  checkCodeFree,
  checkLegalRepresentative,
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
import { checkCompanyFields } from './company.rules';
import { CreateCompanyDto } from './dto/create-company.dto';

/** FIN-01 QT-24 a: the original name of the administrator role, kept next to a renamed one. */
const ADMINISTRATOR_ROLE_NAME = 'Quản trị';

/**
 * Adding a company (FIN-01 UC 4.6, sequence diagram 13). The fields are checked and the company
 * written in one serializable transaction, with its audit lines and notices; mails leave after
 * it. Every broken field is answered at once (`FIELDS_REJECTED`).
 */
@Injectable()
export class CompanyCreationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    private readonly directory: CompanyDirectoryService,
    private readonly notifications: NotificationsService,
    private readonly controlRecipients: ControlRecipientsService,
    private readonly auditLog: AuditLogService,
    private readonly evidences: CompanyEvidenceUploadsService,
  ) {}

  /**
   * Main flow, steps 4 and 5: the company and the administrator role of its creator are saved
   * together or not at all (QT-45.3 b). The creator's sessions stay open (QT-07 e).
   */
  async create(
    user: IAuthUser,
    dto: CreateCompanyDto,
    audit: IAuditContext,
  ): Promise<ICompanyDetail> {
    const writer = { user, audit, actor: (await this.users.findOne(user.id)).name };
    const saved = await orCompanyTaken(
      this.prisma,
      () => this.prisma.serializable((tx) => this.createIn(tx, dto, writer)),
      dto.taxCode,
    );
    this.notifications.dispatchAll(saved.noticeIds);
    return this.directory.findOne(user, saved.id);
  }

  private async createIn(
    tx: Prisma.TransactionClient,
    dto: CreateCompanyDto,
    { user, actor, audit }: IWriter,
  ): Promise<{ id: string; noticeIds: string[] }> {
    const errors = checkCompanyFields({ ...dto, isRoot: false }, () => true);
    const isClean = (field: string): boolean => errors.every((error) => error.field !== field);
    errors.push(...checkEvidenceMarked(dto));
    if (isClean('code')) {
      errors.push(...(await checkCodeFree(tx, dto.code)));
    }
    if (dto.taxCode !== null && isClean('taxCode')) {
      errors.push(...(await checkTaxCodeFree(tx, dto.taxCode, null)));
    }
    if (dto.parentId !== null) {
      errors.push(...(await checkParent(tx, null, dto.parentId)));
    }
    if (dto.legalRepresentativeId !== null) {
      errors.push(...(await checkLegalRepresentative(tx, dto.legalRepresentativeId)));
    }
    if (errors.length > 0) {
      throw fieldsRejected(sortByField(errors));
    }
    const company = await tx.company.create({
      data: {
        code: dto.code,
        name: dto.name,
        shortName: dto.shortName,
        taxCode: dto.taxCode,
        address: dto.address,
        parentCompanyId: dto.parentId,
        ownershipRatio: toStoredRatio(dto.ownershipRatio),
        legalRepId: dto.legalRepresentativeId,
        allowDualRoles: dto.isDualRoleAllowed,
      },
      select: STORED_SELECT,
    });
    const role = ECompanyRole.CompanyAdmin;
    // Assigned by the system: no "assigned by", and the creator's sessions are not ended.
    await tx.userCompanyRole.create({ data: { userId: user.id, companyId: company.id, role } });
    const recipients = await this.controlRecipients.findForRoleAssignment(
      tx,
      user.id,
      company.id,
      role,
    );
    const noticeIds = [
      ...(await this.notifications.recordForAll(tx, recipients, {
        kind: ENotificationKind.RoleAssignedControl,
        payload: {
          actor,
          accountName: actor,
          roleName: await this.findAdministratorRoleName(tx),
          companyName: displayCompanyName(company),
          at: new Date().toISOString(),
        },
      })),
      ...(await this.recordLegalRepresentativeNotice(tx, company, actor)),
      ...(dto.isDualRoleAllowed ? await this.recordDualRolesNotice(tx, company, actor) : []),
    ];
    await this.auditLog.record(tx, audit, [
      composeCompanyEntry(EAuditAction.Create, company.id, { after: toAuditValues(company) }),
      {
        action: EAuditAction.Create,
        objectType: EAuditObjectType.UserCompanyRole,
        module: EAuditModule.Fin01,
        objectId: `${user.id}:${company.id}:${role}`,
        companyId: company.id,
        after: { userId: user.id, companyId: company.id, role },
      },
    ]);
    // The notice about the mark covers the file that came with it: one save, one notice.
    if (dto.evidenceFileId) {
      await this.evidences.attach(tx, company.id, dto.evidenceFileId, { user, audit });
    }
    return { id: company.id, noticeIds };
  }

  /** QT-36c c, Bảng 3.3a: a new company has no director, so the one of the root company is told. */
  private async recordDualRolesNotice(
    tx: Prisma.TransactionClient,
    company: TStored,
    actor: string,
  ): Promise<string[]> {
    const recipients = await this.controlRecipients.findForCompanyChange(tx, company.id, []);
    return this.notifications.recordForAll(tx, recipients, {
      kind: ENotificationKind.DualRolesAllowedControl,
      payload: { actor, companyName: displayCompanyName(company), at: new Date().toISOString() },
    });
  }

  /**
   * QT-38 g, Bảng 3.3a: setting the legal representative, here from nobody, sends the notice the
   * Edit flow sends. The person named is not told about themselves.
   */
  private async recordLegalRepresentativeNotice(
    tx: Prisma.TransactionClient,
    company: TStored,
    actor: string,
  ): Promise<string[]> {
    if (company.legalRepId === null) {
      return [];
    }
    const { name } = await tx.user.findUniqueOrThrow({
      where: { id: company.legalRepId },
      select: { name: true },
    });
    const recipients = await this.controlRecipients.findForCompanyChange(tx, company.id, [
      company.legalRepId,
    ]);
    return this.notifications.recordForAll(tx, recipients, {
      kind: ENotificationKind.CompanyOfficersChangedControl,
      payload: {
        actor,
        companyName: displayCompanyName(company),
        at: new Date().toISOString(),
        changes: [{ kind: ECompanyOfficer.LegalRepresentative, from: null, to: name }],
      },
    });
  }

  /** The display name, followed by the original one when they differ (QT-24 d). */
  private async findAdministratorRoleName(tx: Prisma.TransactionClient): Promise<string> {
    const { displayName } = await tx.companyRoleDefinition.findUniqueOrThrow({
      where: { code: ECompanyRole.CompanyAdmin },
      select: { displayName: true },
    });
    return displayName === ADMINISTRATOR_ROLE_NAME
      ? displayName
      : `${displayName} (${ADMINISTRATOR_ROLE_NAME})`;
  }
}
