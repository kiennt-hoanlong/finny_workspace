import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/** What FIN-02 tells FIN-03 of the projects that name a partner. It writes nothing. */
@Injectable()
export class ProjectCustomersService {
  /**
   * FIN-03 QT-12 a: the partner is the customer of a project, of any company and in any status
   * (Bảng 4.15 dòng 4). One merged into it counts for it, as the project shows (`toCustomerView`).
   * Read in the transaction of the caller, serializable as every save of a customer is: of a
   * deletion and a project that picks the partner at the same moment, one is refused.
   */
  async isCustomer(tx: Prisma.TransactionClient, partnerId: string): Promise<boolean> {
    const project = await tx.project.findFirst({
      where: {
        OR: [{ customerPartnerId: partnerId }, { customerPartner: { mergedIntoId: partnerId } }],
      },
      select: { id: true },
    });
    return project !== null;
  }
}
