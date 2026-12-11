import {
  EApiErrorCode,
  EAuditAction,
  ECompanyRole,
  EDepartmentStatus,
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
import { ACTIVE_USER_WHERE } from '../users/active-user';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { UpdateEmployeeDto } from './dto/update-employee.dto';
import { EmployeeAccessService, workingCompanyOf } from './employee-access.service';
import { EmployeeReadsService } from './employee-reads.service';
import {
  composeEmployeeEntry,
  IDENTITY_FIELDS,
  storeIdentityNumber,
  TEmployeeValues,
  toDateColumn,
} from './employee-store';
import { employeeRefusal, takenEmployeeField } from './employee.errors';
import { checkEmployeeFields, checkLinkChange, TEmployeeField } from './employee.rules';
import { toCalendarDate } from './employee.view';
import { PayrollRequestSubmissionsService } from './payroll/payroll-request-submissions.service';

const UNIQUE_CODES: Readonly<Record<string, EApiErrorCode>> = {
  code: EApiErrorCode.EmployeeCodeTaken,
  userId: EApiErrorCode.EmployeeUserTaken,
  citizenId: EApiErrorCode.EmployeeNumberTaken,
  personalTaxCode: EApiErrorCode.EmployeeNumberTaken,
  socialInsuranceNo: EApiErrorCode.EmployeeNumberTaken,
};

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

/** The references of a form, read in the transaction that saves it. */
interface IReferences {
  departmentId: string;
  managerId: string | null;
  userId: string | null;
}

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
    const id = await this.save(() =>
      this.prisma.serializable(async (tx) => {
        const refs = await this.checkReferences(tx, companyId, null, dto, {
          departmentId: true,
          managerId: true,
          userId: true,
        });
        const taken = await this.checkTaken(tx, companyId, null, dto, (field) =>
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
            ...IDENTITY_FIELDS.reduce(
              (stored, field) => ({
                ...stored,
                ...storeIdentityNumber(field, dto[field], this.cipher, this.hasher),
              }),
              {},
            ),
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
   * record without a citizen id must get one (QT-21 d). The linked account changes under QT-43.7.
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
    await this.save(() =>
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
        const refs = await this.checkReferences(tx, companyId, id, dto, {
          departmentId: changed('departmentId'),
          managerId: changed('managerId') && dto.managerId !== id,
          userId: changed('userId'),
        });
        const taken = await this.checkTaken(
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
            ...IDENTITY_FIELDS.filter(changed).reduce(
              (stored, field) => ({
                ...stored,
                ...storeIdentityNumber(field, next[field], this.cipher, this.hasher),
              }),
              {},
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

  /** Maps what a unique index refused to the field of the form (5b, 5c, 5d, E03, E04). */
  private async save<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      const field = takenEmployeeField(error);
      const code = field ? UNIQUE_CODES[field] : undefined;
      if (field && code) {
        throw fieldsRejected([fieldError(field, code)]);
      }
      throw error;
    }
  }

  /**
   * 5f, 5h: an active department of the company; a working manager of the company; an active
   * account. The linked account gives the record its name (QT-21l). Only the references asked for
   * are checked: an edit checks what changed.
   */
  private async checkReferences(
    tx: Prisma.TransactionClient,
    companyId: string,
    id: string | null,
    refs: IReferences,
    check: Record<keyof IReferences, boolean>,
  ): Promise<{ errors: IApiFieldError[]; userName: string | null }> {
    const errors: IApiFieldError[] = [];
    let userName: string | null = null;
    if (check.departmentId) {
      const department = await tx.department.findFirst({
        where: { id: refs.departmentId },
        select: { companyId: true, status: true, name: true },
      });
      if (department?.companyId !== companyId || department.status !== EDepartmentStatus.Active) {
        errors.push(
          fieldError(
            'departmentId',
            EApiErrorCode.EmployeeDepartmentUnavailable,
            department ? [department.name] : [],
          ),
        );
      }
    }
    if (check.managerId && refs.managerId !== null) {
      const manager = await tx.employee.findFirst({
        where: { id: refs.managerId },
        select: { companyId: true, status: true, code: true },
      });
      if (
        manager?.companyId !== companyId ||
        manager.status !== EEmployeeStatus.Active ||
        refs.managerId === id
      ) {
        errors.push(
          fieldError(
            'managerId',
            EApiErrorCode.EmployeeManagerNotWorking,
            manager ? [manager.code] : [],
          ),
        );
      }
    }
    if (check.userId && refs.userId !== null) {
      const account = await tx.user.findUnique({
        where: { id: refs.userId },
        select: { name: true },
      });
      const isActive =
        account !== null &&
        (await tx.user.count({ where: { id: refs.userId, ...ACTIVE_USER_WHERE } })) > 0;
      if (!isActive) {
        errors.push(fieldError('userId', EApiErrorCode.UserLocked, account ? [account.name] : []));
      } else {
        userName = account.name;
      }
    }
    return { errors, userName };
  }

  /**
   * 5b, 5c, 5d: the code, the account and the three numbers are free in the company. Read here to
   * name the record that holds them; the unique indexes still decide between two saves.
   */
  private async checkTaken(
    tx: Prisma.TransactionClient,
    companyId: string,
    id: string | null,
    values: {
      code: string;
      userId: string | null;
      citizenId?: string | null;
      personalTaxCode?: string | null;
      socialInsuranceNo?: string | null;
    },
    isChecked: (field: string) => boolean,
  ): Promise<IApiFieldError[]> {
    const others = { companyId, ...(id ? { id: { not: id } } : {}) };
    const lookups: [string, Prisma.EmployeeWhereInput | null, EApiErrorCode][] = [
      [
        'code',
        { code: { equals: values.code, mode: 'insensitive' } },
        EApiErrorCode.EmployeeCodeTaken,
      ],
      ['userId', values.userId ? { userId: values.userId } : null, EApiErrorCode.EmployeeUserTaken],
      ...IDENTITY_FIELDS.map((field): [string, Prisma.EmployeeWhereInput | null, EApiErrorCode] => {
        const hash = this.hasher.hashOrNull(values[field] ?? null);
        return [field, hash ? { [`${field}Hash`]: hash } : null, EApiErrorCode.EmployeeNumberTaken];
      }),
    ];
    const errors: IApiFieldError[] = [];
    for (const [field, where, code] of lookups) {
      if (where && isChecked(field)) {
        const holder = await tx.employee.findFirst({
          where: { ...others, ...where },
          select: { code: true },
        });
        if (holder) {
          errors.push(fieldError(field, code, field === 'code' ? [] : [holder.code]));
        }
      }
    }
    return errors;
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
    },
    companyId: string,
  ): Promise<IApiFieldError | null> {
    if (current.userId === null) {
      return null;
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
