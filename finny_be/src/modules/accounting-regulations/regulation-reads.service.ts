import {
  ERegulationTopic,
  IAccountingRegulation,
  IAccountingRegulationDetail,
  IRegulationOption,
  IRegulationQuery,
} from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, ReplacedFileOwnerType } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { IStoredFileContent, UploadedFilesService } from '../../storage/uploaded-files.service';
import { REGULATION_SELECT, toRegulationView, TRegulationRow } from './regulation.view';

type TClient = Prisma.TransactionClient;

/** What points at a regulation (QT-34 b, issue #27). */
export interface IRegulationReferences {
  policyCount: number;
  accountCodes: string[];
}

/** "Quy chế hạch toán" of the working company (UC 4.7 Quy chế bước 1). */
@Injectable()
export class RegulationReadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly files: UploadedFilesService,
  ) {}

  /** Newest start date first; filters by topic and "Thiếu tệp". */
  async findAll(companyId: string, query: IRegulationQuery): Promise<IAccountingRegulation[]> {
    const rows = await this.prisma.accountingRegulation.findMany({
      where: {
        companyId,
        ...(query.topic && { topic: query.topic }),
        ...(query.isMissingFile !== undefined && {
          signedFileId: query.isMissingFile ? null : { not: null },
        }),
      },
      select: REGULATION_SELECT,
      orderBy: [{ appliesFrom: 'desc' }, { documentNo: 'asc' }],
    });
    return rows.map(toRegulationView);
  }

  /** The picker of a policy choice or of lifting a posting lock. */
  async findOptions(companyId: string): Promise<IRegulationOption[]> {
    const rows = await this.prisma.accountingRegulation.findMany({
      where: { companyId },
      select: { id: true, documentNo: true, topic: true, signedFileId: true },
      orderBy: { documentNo: 'asc' },
    });
    return rows.map(({ id, documentNo, topic, signedFileId }) => ({
      id,
      documentNo,
      topic: topic,
      isMissingFile: signedFileId === null,
    }));
  }

  /** Quy chế bước 1: the detail with the choices and accounts that point at it. */
  async findDetail(companyId: string, id: string): Promise<IAccountingRegulationDetail> {
    const row = await this.findRow(this.prisma, companyId, id);
    const [choices, accounts, replaced] = await Promise.all([
      this.prisma.accountingPolicyChoice.findMany({
        where: { regulationId: id },
        select: { policyKey: true, fiscalYear: { select: { year: true } } },
        orderBy: [{ fiscalYear: { year: 'desc' } }, { policyKey: 'asc' }],
      }),
      this.prisma.account.findMany({
        where: { unlockRegulationId: id },
        select: { id: true, code: true },
        orderBy: { code: 'asc' },
      }),
      this.findReplacedFiles(id),
    ]);
    return {
      ...toRegulationView(row),
      policyChoices: choices.map(({ policyKey, fiscalYear }) => ({
        year: fiscalYear.year,
        policyKey,
      })),
      accounts,
      replacedFiles: replaced,
    };
  }

  /** The signed file, or one it replaced, of a regulation of the working company. */
  async readFile(companyId: string, id: string, fileId: string): Promise<IStoredFileContent> {
    const row = await this.findRow(this.prisma, companyId, id);
    const isOwn =
      row.signedFileId === fileId ||
      (await this.findReplacedFiles(id)).some((file) => file.id === fileId);
    if (!isOwn) {
      throw new NotFoundException('File not found');
    }
    return this.files.read(fileId);
  }

  /** A regulation of the company; one of another company is not found. */
  async findRow(client: TClient, companyId: string, id: string): Promise<TRegulationRow> {
    const row = await this.findRowIfAny(client, companyId, id);
    if (!row) {
      throw new NotFoundException('Regulation not found');
    }
    return row;
  }

  findRowIfAny(client: TClient, companyId: string, id: string): Promise<TRegulationRow | null> {
    return client.accountingRegulation.findFirst({
      where: { id, companyId },
      select: REGULATION_SELECT,
    });
  }

  async findView(client: TClient, companyId: string, id: string): Promise<IAccountingRegulation> {
    return toRegulationView(await this.findRow(client, companyId, id));
  }

  async findReferences(client: TClient, id: string): Promise<IRegulationReferences> {
    const [policyCount, accounts] = await Promise.all([
      client.accountingPolicyChoice.count({ where: { regulationId: id } }),
      client.account.findMany({
        where: { unlockRegulationId: id },
        select: { code: true },
        orderBy: { code: 'asc' },
      }),
    ]);
    return { policyCount, accountCodes: accounts.map(({ code }) => code) };
  }

  /** QT-12: the company has a regulation on this topic (UC 4.2 nhánh 4e). */
  async hasTopic(client: TClient, companyId: string, topic: ERegulationTopic): Promise<boolean> {
    return (await client.accountingRegulation.count({ where: { companyId, topic } })) > 0;
  }

  /** QT-11 c, QT-63 f: the regulation belongs to that company. */
  async isOfCompany(client: TClient, id: string, companyId: string): Promise<boolean> {
    return (await this.findRef(client, id, companyId)) !== null;
  }

  /** A regulation of that company as a notice names it; `null` for one of another company. */
  async findRef(
    client: TClient,
    id: string,
    companyId: string,
  ): Promise<{ id: string; documentNo: string; companyName: string } | null> {
    const row = await client.accountingRegulation.findFirst({
      where: { id, companyId },
      select: { id: true, documentNo: true, company: { select: { name: true } } },
    });
    return row && { id: row.id, documentNo: row.documentNo, companyName: row.company.name };
  }

  private async findReplacedFiles(
    id: string,
  ): Promise<IAccountingRegulationDetail['replacedFiles']> {
    const rows = await this.prisma.replacedFile.findMany({
      where: { ownerType: ReplacedFileOwnerType.REGULATION, ownerId: id },
      select: { replacedAt: true, file: { select: { id: true, fileName: true, sizeBytes: true } } },
      orderBy: { replacedAt: 'desc' },
    });
    return rows.map(({ replacedAt, file }) => ({ ...file, replacedAt: replacedAt.toISOString() }));
  }
}
