import { IBank, isForeignBank } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { BANK_VIEW_SELECT } from './bank.view';

/** "Ngân hàng nước ngoài" last, the others by short name. */
const byShortName = (a: IBank, b: IBank): number =>
  Number(isForeignBank(a)) - Number(isForeignBank(b)) ||
  a.shortName.localeCompare(b.shortName, 'vi', { sensitivity: 'base' });

@Injectable()
export class BanksService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The whole catalogue: a few dozen banks, for a picker to search by short name, full name or
   * SWIFT code (QT-31 d). In the order of the short names, the name a picker shows first, with
   * "Ngân hàng nước ngoài" last (QT-31 a). Sorted
   * here rather than by the database, whose collation may put every upper case letter before the
   * lower case ones.
   */
  async findAll(): Promise<IBank[]> {
    const banks = await this.prisma.bank.findMany({ select: BANK_VIEW_SELECT });
    return banks.sort(byShortName);
  }
}
