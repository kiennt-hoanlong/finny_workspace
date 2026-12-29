import { EApiErrorCode, EDepartmentStatus, EEmployeeStatus, IApiFieldError } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PiiHashService } from '../../common/crypto/pii-hash.service';
import { fieldError, fieldsRejected } from '../../common/exceptions/fields-rejected';
import { displayCompanyName } from '../../common/rules/company-name';
import { escapeLikePattern } from '../../database/prisma-filters';
import { PrismaService } from '../../database/prisma.service';
import { ACTIVE_USER_WHERE } from '../users/active-user';
import { IDENTITY_FIELDS } from './employee-store';
import { takenEmployeeField } from './employee.errors';

const UNIQUE_CODES: Readonly<Record<string, EApiErrorCode>> = {
  code: EApiErrorCode.EmployeeCodeTaken,
  userId: EApiErrorCode.EmployeeUserTaken,
  citizenId: EApiErrorCode.EmployeeNumberTaken,
  personalTaxCode: EApiErrorCode.EmployeeNumberTaken,
  socialInsuranceNo: EApiErrorCode.EmployeeNumberTaken,
};

/** The references of a form, read in the transaction that saves it. */
interface IReferences {
  departmentId: string;
  managerId: string | null;
  userId: string | null;
}

/**
 * The rules of the record form that read the database (FIN-01 UC 4.8, 5b to 5d, 5f, 5h), shared by
 * adding and editing a record and by adding a prior leaver. Each runs in the transaction that
 * saves.
 */
@Injectable()
export class EmployeeFormChecksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly hasher: PiiHashService,
  ) {}

  /**
   * Maps what a unique index refused to the field of the form (5b, 5c, 5d, E03, E04). `code` is the
   * one a new record is saved under.
   */
  async save<T>(
    { companyId, code: newCode }: { companyId: string; code?: string },
    work: () => Promise<T>,
  ): Promise<T> {
    try {
      return await work();
    } catch (error) {
      const field = takenEmployeeField(error);
      const code = field ? UNIQUE_CODES[field] : undefined;
      if (field && code) {
        throw fieldsRejected([
          field === 'code' && newCode !== undefined
            ? await this.composeCodeTaken(this.prisma, companyId, newCode)
            : fieldError(field, code),
        ]);
      }
      throw error;
    }
  }

  /**
   * 5f, 5h: an active department of the company; a working manager of the company; an active
   * account. The linked account gives the record its name (QT-21l). Only the references asked for
   * are checked: an edit checks what changed.
   */
  async checkReferences(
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
      // Held until the save is done: a new name given to the account meanwhile either waits and
      // then reaches this record, or makes this save run again (`renameLinkedEmployees`).
      const [account = null] = await tx.$queryRaw<{ name: string }[]>`
        SELECT "name" FROM "users" WHERE "id" = ${refs.userId} FOR SHARE`;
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
  async checkTaken(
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
        values.code
          ? { code: { equals: escapeLikePattern(values.code), mode: 'insensitive' } }
          : null,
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
          errors.push(
            field === 'code'
              ? await this.composeCodeTaken(tx, companyId, values.code)
              : fieldError(field, code, [holder.code]),
          );
        }
      }
    }
    return errors;
  }

  /** 5b (MSG-CHUNG-24) names the code as typed and the company. */
  private async composeCodeTaken(
    client: Prisma.TransactionClient,
    companyId: string,
    code: string,
  ): Promise<IApiFieldError> {
    const company = await client.company.findUniqueOrThrow({
      where: { id: companyId },
      select: { name: true, shortName: true },
    });
    return fieldError('code', EApiErrorCode.EmployeeCodeTaken, [code, displayCompanyName(company)]);
  }
}
