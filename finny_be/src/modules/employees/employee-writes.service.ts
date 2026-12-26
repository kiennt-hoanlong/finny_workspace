import {
  EApiErrorCode,
  EAuditAction,
  ECompanyRole,
  EEmployeeStatus,
  EPayrollRequestKind,
  EPayrollRequestStatus,
  IApiFieldError,
  IEmployeeDetail,
} from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, UserStatus } from '@prisma/client';
import { PiiCipherService } from '../../common/crypto/pii-cipher.service';
import { PiiHashService } from '../../common/crypto/pii-hash.service';
import { fieldError, fieldsRejected } from '../../common/exceptions/fields-rejected';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { calendarDateOf } from '../../common/rules/calendar';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { PasswordConfirmationService } from '../auth/password-confirmation.service';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { UpdateEmployeeDto } from './dto/update-employee.dto';
import { EmployeeAccessService, workingCompanyOf } from './employee-access.service';
import { EmployeeFormChecksService } from './employee-form-checks.service';
import { EmployeeReadsService } from './employee-reads.service';
import {
  composeEmployeeEntry,
  IDENTITY_FIELDS,
  storeIdentityNumbers,
  TEmployeeValues,
  toDateColumn,
} from './employee-store';
import { employeeRefusal } from './employee.errors';
import { checkEmployeeFields, checkLinkChange, TEmployeeField } from './employee.rules';
import { toCalendarDate } from './employee.view';
import { PayrollRequestSubmissionsService } from './payroll/payroll-request-submissions.service';
import { isResignedPriorLeaver } from './prior-leaver.rules';

/** What an edit may change, in clear, as compared and logged. */
interface IEditableValues {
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
    private readonly passwordConfirmation: PasswordConfirmationService,
    private readonly submissions: PayrollRequestSubmissionsService,
    private readonly reads: EmployeeReadsService,
    private readonly access: EmployeeAccessService,
    private readonly checks: EmployeeFormChecksService,
  ) {}

  /**
   * Steps 2 to 5: every broken field at once. A payroll account typed here asks for the password
   * and becomes a request; the three fields of the record stay empty (step 4, QT-44.2).
   */
  async create(
    user: IAuthUser,
    dto: CreateEmployeeDto,
    confirmPassword: string | undefined,
    audit: IAuditContext,
  ): Promise<IEmployeeDetail> {
    const companyId = workingCompanyOf(user);
    const today = calendarDateOf(new Date());
    const errors = checkEmployeeFields(dto, () => true, today);
    if (errors.length > 0) {
      throw fieldsRejected(errors);
    }
    if (dto.payrollAccount !== null) {
      await this.passwordConfirmation.confirm(user, confirmPassword, audit);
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
        if (dto.payrollAccount !== null) {
          await this.submissions.submitForNewRecord(
            tx,
            user,
            created.id,
            {
              kind: EPayrollRequestKind.Add,
              bankId: dto.payrollAccount.bankId,
              accountNo: dto.payrollAccount.accountNo,
              holder: dto.payrollAccount.holder,
              reason: '',
              documentId: dto.payrollAccount.documentId,
              acknowledged: dto.acknowledged,
            },
            audit,
          );
        }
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
   * The edit flow: the code stays; only fields whose value changed are checked (QT-22), but a
   * record without a citizen id must get one (QT-21 d), save a prior leaver still resigned (QT-43.8
   * d). The linked account changes under QT-43.7.
   */
  async update(
    user: IAuthUser,
    id: string,
    dto: UpdateEmployeeDto,
    audit: IAuditContext,
  ): Promise<IEmployeeDetail> {
    const companyId = workingCompanyOf(user);
    const today = calendarDateOf(new Date());
    await this.access.assertInCompany(companyId, id, audit, `/employees/${id}`);
    await this.checks.save({ companyId }, () =>
      this.prisma.serializable(async (tx) => {
        const current = await tx.employee.findFirst({ where: { id, companyId } });
        if (!current) {
          throw new NotFoundException('Employee record not found');
        }
        if (current.updatedAt.getTime() !== new Date(dto.updatedAt).getTime()) {
          throw employeeRefusal.changed();
        }
        const plain = (stored: string | null): string | null =>
          stored === null ? null : this.cipher.decrypt(stored);
        const before: IEditableValues = {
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
        const isChecked = (field: TEmployeeField): boolean =>
          changed(field) || (field === 'citizenId' && before.citizenId === null);
        const errors: IApiFieldError[] = checkEmployeeFields(
          {
            ...next,
            code: current.code,
            fullName: next.fullName ?? '',
            departmentId: dto.departmentId,
            payrollAccount: null,
          },
          isChecked,
          today,
          { isCitizenIdRequired: !isResignedPriorLeaver(current) },
        );
        if (changed('managerId') && dto.managerId === id) {
          errors.push(fieldError('managerId', EApiErrorCode.EmployeeManagerSelf));
        }
        if (changed('userId')) {
          const linkError = await this.checkLink(tx, current, companyId);
          if (linkError) {
            errors.push(linkError);
          }
        }
        const refs = await this.checks.checkReferences(tx, companyId, id, dto, {
          departmentId: changed('departmentId'),
          managerId: changed('managerId') && dto.managerId !== id,
          userId: changed('userId'),
        });
        const taken = await this.checks.checkTaken(
          tx,
          companyId,
          id,
          { ...next, code: current.code },
          (field) => changed(field),
        );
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
          throw employeeRefusal.changed();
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

  /** 5i (QT-43.7): whether the linked account may be removed or changed now. */
  private async checkLink(
    tx: Prisma.TransactionClient,
    current: {
      id: string;
      status: string;
      userId: string | null;
      resignationDate: Date | null;
      bankAccountNo: string | null;
      isPriorLeaver: boolean;
    },
    companyId: string,
  ): Promise<IApiFieldError | null> {
    if (current.userId === null) {
      // QT-43.8 a: a prior leaver gets no account while the record is resigned.
      return isResignedPriorLeaver(current)
        ? fieldError('userId', EApiErrorCode.EmployeeLinkResignedUnlinked)
        : null;
    }
    const [isAccountOpen, requests, pending, isChiefAccountant] = await Promise.all([
      tx.user.count({ where: { id: current.userId, status: UserStatus.ACTIVE } }),
      tx.payrollAccountRequest.count({ where: { employeeId: current.id } }),
      tx.payrollAccountRequest.count({
        where: { employeeId: current.id, status: EPayrollRequestStatus.Pending },
      }),
      tx.userCompanyRole.count({
        where: { userId: current.userId, companyId, role: ECompanyRole.ChiefAccountant },
      }),
    ]);
    return checkLinkChange({
      status: current.status as EEmployeeStatus,
      resignationDate: toCalendarDate(current.resignationDate),
      isAccountOpen: isAccountOpen > 0,
      hasPayrollAccountOrRequest: current.bankAccountNo !== null || requests > 0,
      hasPendingRequest: pending > 0,
      isChiefAccountant: isChiefAccountant > 0,
    });
  }
}
