import {
  EApiErrorCode,
  EAuditAction,
  EEmployeeStatus,
  EPayrollRequestStatus,
  IApiFieldError,
  IEmployeeDetail,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma, UserStatus } from '@prisma/client';
import { PiiCipherService } from '../../common/crypto/pii-cipher.service';
import { PiiHashService } from '../../common/crypto/pii-hash.service';
import { fieldError, fieldsRejected } from '../../common/exceptions/fields-rejected';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { calendarDateOf } from '../../common/rules/calendar';
import { PrismaService } from '../../database/prisma.service';
import { RecordVersionsService } from '../access-control/record-versions.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { findRoleNames } from '../roles/role-names';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { UpdateEmployeeDto } from './dto/update-employee.dto';
import { EmployeeAccessService, workingCompanyOf } from './employee-access.service';
import { EmployeeFormChecksService } from './employee-form-checks.service';
import { EmployeeReadsService } from './employee-reads.service';
import {
  composeEmployeeEntry,
  composeEmployeeRecord,
  IDENTITY_FIELDS,
  storeIdentityNumbers,
  TEmployeeValues,
  toDateColumn,
} from './employee-store';
import {
  checkCodeCharacters,
  checkEmployeeFields,
  checkHireDate,
  checkLinkChange,
  TEmployeeField,
  WORKING_RECORD_ROLES,
} from './employee.rules';
import { toCalendarDate } from './employee.view';
import { isResignedPriorLeaver } from './prior-leaver.rules';

/** What an edit may change, in clear, as compared and logged. */
interface IEditableValues {
  code: string;
  fullName: string | null;
  userId: string | null;
  departmentId: string;
  jobTitle: string | null;
  managerId: string | null;
  citizenId: string | null;
  personalTaxCode: string | null;
  socialInsuranceNo: string | null;
  hireDate: string | null;
}

const EDITABLE_FIELDS: readonly (keyof IEditableValues)[] = [
  'code',
  'fullName',
  'userId',
  'departmentId',
  'jobTitle',
  'managerId',
  'citizenId',
  'personalTaxCode',
  'socialInsuranceNo',
  'hireDate',
];

const isEditableField = (field: string): field is keyof IEditableValues =>
  (EDITABLE_FIELDS as readonly string[]).includes(field);

/**
 * Adding and editing employee records (FIN-01 UC 4.8, main flow and edit flow, sequence diagram
 * 16). Each save reads its rules and writes in one serializable transaction with its audit line;
 * the unique indexes decide between two saves of one code, account or number (E03, E04).
 */
@Injectable()
export class EmployeeWritesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cipher: PiiCipherService,
    private readonly hasher: PiiHashService,
    private readonly auditLog: AuditLogService,
    private readonly reads: EmployeeReadsService,
    private readonly access: EmployeeAccessService,
    private readonly checks: EmployeeFormChecksService,
    private readonly versions: RecordVersionsService,
  ) {}

  /**
   * Steps 2 to 5: every broken field at once. A new record has no payroll account and starts no
   * request: its owner asks for one on "Hồ sơ của tôi" once an account is linked (step 4, QT-44.2).
   */
  async create(
    user: IAuthUser,
    dto: CreateEmployeeDto,
    audit: IAuditContext,
  ): Promise<IEmployeeDetail> {
    const companyId = workingCompanyOf(user);
    const today = calendarDateOf(new Date());
    const errors = checkEmployeeFields(dto, () => true, today);
    if (errors.length > 0) {
      throw fieldsRejected(errors);
    }
    const id = await this.checks.save({ companyId, code: dto.code }, () =>
      this.prisma.serializable(async (tx) => {
        const refs = await this.checks.checkReferences(tx, companyId, null, dto, {
          departmentId: true,
          managerId: true,
          userId: true,
        });
        const taken = await this.checks.checkTaken(tx, companyId, null, dto, (field) =>
          ['code', 'userId', ...IDENTITY_FIELDS].includes(field),
        );
        if (refs.errors.length + taken.length > 0) {
          throw fieldsRejected([...refs.errors, ...taken]);
        }
        const created = await tx.employee.create({
          data: {
            companyId,
            code: dto.code,
            fullName: refs.userName ?? dto.fullName,
            userId: dto.userId,
            departmentId: dto.departmentId,
            jobTitle: dto.jobTitle,
            managerId: dto.managerId,
            hireDate: toDateColumn(dto.hireDate),
            ...storeIdentityNumbers(IDENTITY_FIELDS, dto, this.cipher, this.hasher),
          },
          select: { id: true },
        });
        await this.auditLog.record(
          tx,
          audit,
          composeEmployeeEntry(EAuditAction.Create, created.id, companyId, {
            after: {
              code: dto.code,
              fullName: refs.userName ?? dto.fullName,
              userId: dto.userId,
              departmentId: dto.departmentId,
              jobTitle: dto.jobTitle,
              managerId: dto.managerId,
              citizenId: dto.citizenId,
              personalTaxCode: dto.personalTaxCode,
              socialInsuranceNo: dto.socialInsuranceNo,
              hireDate: dto.hireDate,
              status: EEmployeeStatus.Active,
            },
          }),
        );
        return created.id;
      }),
    );
    return this.reads.findOne(user, id);
  }

  /**
   * The edit flow: only fields whose value changed are checked (QT-22), but a record without a
   * citizen id must get one (QT-21 d), save a prior leaver still resigned (QT-43.8 d). The linked
   * account changes under QT-43.7.
   */
  async update(
    user: IAuthUser,
    id: string,
    dto: UpdateEmployeeDto,
    audit: IAuditContext,
  ): Promise<IEmployeeDetail> {
    const companyId = workingCompanyOf(user);
    const today = calendarDateOf(new Date());
    await this.access.assertWritable(companyId, id, audit, `/employees/${id}`);
    await this.checks.save({ companyId, code: dto.code }, () =>
      this.prisma.serializable(async (tx) => {
        const current =
          (await tx.employee.findFirst({ where: { id, companyId } })) ??
          (await this.access.refuseMissing(tx, companyId, id, audit));
        const plain = (stored: string | null): string | null =>
          stored === null ? null : this.cipher.decrypt(stored);
        const before: IEditableValues = {
          code: current.code,
          fullName: current.fullName,
          userId: current.userId,
          departmentId: current.departmentId,
          jobTitle: current.jobTitle,
          managerId: current.managerId,
          citizenId: plain(current.citizenId),
          personalTaxCode: plain(current.personalTaxCode),
          socialInsuranceNo: plain(current.socialInsuranceNo),
          hireDate: toCalendarDate(current.hireDate),
        };
        const next: IEditableValues = {
          code: dto.code ?? before.code,
          fullName: current.userId === null && dto.userId === null ? dto.fullName : before.fullName,
          userId: dto.userId,
          departmentId: dto.departmentId,
          jobTitle: dto.jobTitle,
          managerId: dto.managerId,
          citizenId: dto.citizenId === undefined ? before.citizenId : dto.citizenId,
          personalTaxCode:
            dto.personalTaxCode === undefined ? before.personalTaxCode : dto.personalTaxCode,
          socialInsuranceNo:
            dto.socialInsuranceNo === undefined ? before.socialInsuranceNo : dto.socialInsuranceNo,
          hireDate: dto.hireDate,
        };
        const changed = (field: string): boolean =>
          isEditableField(field) && next[field] !== before[field];
        const verdict = await this.versions.assertFresh(
          tx,
          composeEmployeeRecord(current),
          dto.updatedAt,
          audit,
          !EDITABLE_FIELDS.some(changed),
        );
        if (verdict === 'repeat') {
          return id;
        }
        const isChecked = (field: TEmployeeField): boolean =>
          changed(field) || (field === 'citizenId' && before.citizenId === null);
        const errors: IApiFieldError[] = checkEmployeeFields(
          {
            ...next,
            fullName: next.fullName ?? '',
            departmentId: dto.departmentId,
          },
          isChecked,
          today,
          { isCitizenIdRequired: !isResignedPriorLeaver(current) },
        );
        if (changed('code')) {
          errors.push(...checkCodeCharacters(next.code));
        }
        if (changed('hireDate')) {
          const lastDay = toCalendarDate(current.resignationDate);
          errors.push(...checkHireDate(next.hireDate, lastDay, today));
        }
        if (changed('managerId') && dto.managerId === id) {
          errors.push(fieldError('managerId', EApiErrorCode.EmployeeManagerSelf));
        }
        if (changed('userId')) {
          const linkError = await this.checkLink(tx, current);
          if (linkError) {
            errors.push(linkError);
          }
        }
        const refs = await this.checks.checkReferences(tx, companyId, id, dto, {
          departmentId: changed('departmentId'),
          managerId: changed('managerId') && dto.managerId !== id,
          userId: changed('userId'),
        });
        const taken = await this.checks.checkTaken(tx, companyId, id, next, changed);
        errors.push(...refs.errors, ...taken);
        if (errors.length > 0) {
          throw fieldsRejected(errors);
        }
        if (refs.userName !== null) {
          next.fullName = refs.userName;
        }
        const changedFields = EDITABLE_FIELDS.filter(changed);
        if (changedFields.length === 0) {
          return id;
        }
        const now = new Date();
        const { count } = await tx.employee.updateMany({
          where: { id, updatedAt: current.updatedAt },
          data: {
            code: next.code,
            fullName: next.fullName ?? current.fullName,
            userId: dto.userId,
            departmentId: dto.departmentId,
            jobTitle: dto.jobTitle,
            managerId: dto.managerId,
            hireDate: toDateColumn(dto.hireDate),
            ...storeIdentityNumbers(
              IDENTITY_FIELDS.filter(changed),
              next,
              this.cipher,
              this.hasher,
            ),
            ...(changed('userId') && current.userId !== null
              ? { formerUserId: current.userId, formerUserUnlinkedAt: now }
              : {}),
          },
        });
        if (count === 0) {
          // Not reached by two saves at once: the serializable transaction of the later runs again.
          throw new Error('The record changed inside the transaction that read it');
        }
        const pick = (values: IEditableValues): TEmployeeValues =>
          Object.fromEntries(changedFields.map((field) => [field, values[field]]));
        await this.auditLog.record(
          tx,
          audit,
          composeEmployeeEntry(EAuditAction.Update, id, companyId, {
            before: pick(before),
            after: pick(next),
          }),
        );
        return id;
      }),
    );
    return this.reads.findOne(user, id);
  }

  /**
   * 5i (QT-43.7): whether the account may be linked, removed or changed now. Read in the transaction
   * that saves, so the last two working records of an account are not unlinked at once (QT-11a).
   */
  private async checkLink(
    tx: Prisma.TransactionClient,
    current: {
      id: string;
      status: string;
      userId: string | null;
      resignationDate: Date | null;
      bankAccountNo: string | null;
    },
  ): Promise<IApiFieldError | null> {
    const { id, userId } = current;
    const isWorking = current.status === EEmployeeStatus.Active;
    const [openAccounts, requests, pending, rolesOnLastRecord, headedHrDepartments] =
      await Promise.all([
        userId === null ? 0 : tx.user.count({ where: { id: userId, status: UserStatus.ACTIVE } }),
        tx.payrollAccountRequest.count({ where: { employeeId: id } }),
        tx.payrollAccountRequest.count({
          where: { employeeId: id, status: EPayrollRequestStatus.Pending },
        }),
        userId === null || !isWorking ? [] : this.findRolesOnLastRecord(tx, id, userId),
        // QT-43.7 c: at any company, whatever the state of that department.
        userId === null
          ? 0
          : tx.department.count({ where: { headUserId: userId, isHrDepartment: true } }),
      ]);
    return checkLinkChange({
      status: current.status as EEmployeeStatus,
      resignationDate: toCalendarDate(current.resignationDate),
      isLinked: userId !== null,
      isAccountOpen: openAccounts > 0,
      hasPayrollAccount: current.bankAccountNo !== null,
      hasPayrollRequest: requests > 0,
      hasPendingRequest: pending > 0,
      rolesOnLastRecord,
      isHrHead: headedHrDepartments > 0,
    });
  }

  /**
   * QT-43.7 h: the names of the roles needing a working record that the account holds, when it has no
   * working record but this one. Both count at every company of the group (QT-45.1 e).
   */
  private async findRolesOnLastRecord(
    tx: Prisma.TransactionClient,
    id: string,
    userId: string,
  ): Promise<string[]> {
    const others = await tx.employee.count({
      where: { userId, status: EEmployeeStatus.Active, id: { not: id } },
    });
    if (others > 0) {
      return [];
    }
    const held = await tx.userCompanyRole.findMany({
      where: { userId, role: { in: [...WORKING_RECORD_ROLES] } },
      select: { role: true },
    });
    if (held.length === 0) {
      return [];
    }
    const names = await findRoleNames(tx);
    return WORKING_RECORD_ROLES.filter((role) => held.some((row) => row.role === role)).map(
      (role) => names.get(role) ?? role,
    );
  }
}
