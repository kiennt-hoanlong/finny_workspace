import { EPayrollRequestStatus, IProfilePersonalData } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { PiiCipherService } from '../../common/crypto/pii-cipher.service';
import { PrismaService } from '../../database/prisma.service';
import { EMPLOYEE_SELECT, TEmployeeRow, toProfilePersonalData } from './employee.view';

/**
 * The personal data the owner sees on "Hồ sơ của tôi" (QT-21 j, QT-44.2 e): their own records,
 * masked, without "Hiện", and the request waiting on each.
 */
@Injectable()
export class EmployeeProfileService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cipher: PiiCipherService,
  ) {}

  async findOwn(userId: string): Promise<IProfilePersonalData[]> {
    const records = await this.prisma.employee.findMany({
      where: { userId },
      orderBy: { company: { code: 'asc' } },
      select: {
        ...EMPLOYEE_SELECT,
        payrollAccountRequests: {
          where: { status: EPayrollRequestStatus.Pending },
          select: { kind: true, submittedAt: true },
        },
      },
    });
    return records.map(({ payrollAccountRequests: [pending], ...row }) =>
      toProfilePersonalData(
        row as TEmployeeRow,
        (stored) => this.cipher.decrypt(stored),
        pending ? { kind: pending.kind, submittedAt: pending.submittedAt.toISOString() } : null,
      ),
    );
  }
}
