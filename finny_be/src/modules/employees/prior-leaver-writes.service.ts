import { EAuditAction, EEmployeeStatus, IEmployeeDetail } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PiiCipherService } from '../../common/crypto/pii-cipher.service';
import { PiiHashService } from '../../common/crypto/pii-hash.service';
import { fieldsRejected } from '../../common/exceptions/fields-rejected';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { calendarDateOf } from '../../common/rules/calendar';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { CreatePriorLeaverDto } from './dto/create-prior-leaver.dto';
import { workingCompanyOf } from './employee-access.service';
import { EmployeeFormChecksService } from './employee-form-checks.service';
import { EmployeeReadsService } from './employee-reads.service';
import {
  composeEmployeeEntry,
  IDENTITY_FIELDS,
  storeIdentityNumbers,
  toDateColumn,
} from './employee-store';
import { checkPriorLeaverFields } from './prior-leaver.rules';

/**
 * Adding the record of someone who left before the group used Finny (FIN-01 QT-43.8, UC 4.8). It
 * is saved resigned and already marked as handled by the 00:00 job, so that job never settles it:
 * no account to lock, no role to remove, no notice.
 */
@Injectable()
export class PriorLeaverWritesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cipher: PiiCipherService,
    private readonly hasher: PiiHashService,
    private readonly auditLog: AuditLogService,
    private readonly checks: EmployeeFormChecksService,
    private readonly reads: EmployeeReadsService,
  ) {}

  /** Every broken field at once, those only the database knows included (NFR 8). */
  async create(
    user: IAuthUser,
    dto: CreatePriorLeaverDto,
    audit: IAuditContext,
  ): Promise<IEmployeeDetail> {
    const companyId = workingCompanyOf(user);
    const id = await this.checks.save({ companyId, code: dto.code }, () =>
      this.prisma.serializable(async (tx) => {
        await this.assertValid(tx, companyId, dto);
        return this.insert(tx, companyId, dto, audit);
      }),
    );
    return this.reads.findOne(user, id);
  }

  /** Bước 2: 5a, 5b, 5d, 5f, 5g, 5k, 5l and N1a. A field already refused is not looked up. */
  private async assertValid(
    tx: Prisma.TransactionClient,
    companyId: string,
    dto: CreatePriorLeaverDto,
  ): Promise<void> {
    const errors = checkPriorLeaverFields(dto, calendarDateOf(new Date()));
    const refused = new Set(errors.map(({ field }) => field));
    const values = { ...dto, userId: null };
    const references = await this.checks.checkReferences(tx, companyId, null, values, {
      departmentId: !refused.has('departmentId'),
      managerId: true,
      userId: false,
    });
    const taken = await this.checks.checkTaken(
      tx,
      companyId,
      null,
      values,
      (field) => !refused.has(field),
    );
    errors.push(...references.errors, ...taken);
    if (errors.length > 0) {
      throw fieldsRejected(errors);
    }
  }

  private async insert(
    tx: Prisma.TransactionClient,
    companyId: string,
    dto: CreatePriorLeaverDto,
    audit: IAuditContext,
  ): Promise<string> {
    const { code, fullName, departmentId, jobTitle, managerId } = dto;
    const status = EEmployeeStatus.Resigned;
    const { id } = await tx.employee.create({
      data: {
        companyId,
        code,
        fullName,
        departmentId,
        jobTitle,
        managerId,
        hireDate: toDateColumn(dto.hireDate),
        resignationDate: toDateColumn(dto.resignationDate),
        status,
        resignationProcessedAt: new Date(),
        isPriorLeaver: true,
        ...storeIdentityNumbers(IDENTITY_FIELDS, dto, this.cipher, this.hasher),
      },
      select: { id: true },
    });
    await this.auditLog.record(
      tx,
      audit,
      composeEmployeeEntry(EAuditAction.Create, id, companyId, {
        after: {
          code,
          fullName,
          departmentId,
          jobTitle,
          managerId,
          citizenId: dto.citizenId,
          personalTaxCode: dto.personalTaxCode,
          socialInsuranceNo: dto.socialInsuranceNo,
          hireDate: dto.hireDate,
          resignationDate: dto.resignationDate,
          status,
          isPriorLeaver: 'true',
        },
      }),
    );
    return id;
  }
}
