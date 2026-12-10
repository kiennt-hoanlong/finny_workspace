import { IBank } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

const byName = (a: IBank, b: IBank): number =>
  a.name.localeCompare(b.name, 'vi', { sensitivity: 'base' });

@Injectable()
export class BanksService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The whole catalogue: a few dozen banks, for a picker to search. Sorted here rather than by the
   * database, whose collation may put every upper case letter before the lower case ones.
   */
  async findAll(): Promise<IBank[]> {
    const banks = await this.prisma.bank.findMany({ select: { id: true, code: true, name: true } });
    return banks.sort(byName);
  }
}
