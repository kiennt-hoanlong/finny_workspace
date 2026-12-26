import { ECompanyStatus, EPayrollRequestStatus, IProfilePersonalData } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { PiiCipherService } from '../../common/crypto/pii-cipher.service';
import { PrismaService } from '../../database/prisma.service';
import { EMPLOYEE_SELECT, TEmployeeRow, toProfilePersonalData } from './employee.view';

/**
 * What the owner sees of their own records on "Hồ sơ của tôi" (QT-21 j, QT-44.2 e, UC 4.2 H1a,
 * H1b): the records linked to their account at every company, an inactive one included, masked,
 * without "Hiện"; with the request that waits and the latest one, to say what may be asked now.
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
        company: { select: { code: true, name: true, shortName: true, status: true } },
        // The newest first: the latest request, and with it the one that waits when one does.
        payrollAccountRequests: {
          orderBy: { submittedAt: 'desc' },
          take: 1,
          select: {
            id: true,
            kind: true,
            status: true,
            submittedAt: true,
            submittedById: true,
            rejectReason: true,
          },
        },
      },
    });
    return records.map(({ payrollAccountRequests: [latest], ...row }) =>
      toProfilePersonalData(row as TEmployeeRow, (stored) => this.cipher.decrypt(stored), {
        callerId: userId,
        isCompanyActive: row.company.status === ECompanyStatus.Active,
        pending: latest?.status === EPayrollRequestStatus.Pending ? latest : null,
        latest: latest ?? null,
      }),
    );
  }
}
