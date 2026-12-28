import {
  EApprovalTargetType,
  ECompanyRole,
  IFiscalYearDefaults,
  IFiscalYearListFilter,
  IPendingStatementsChange,
} from '@finny/shared';
import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ReplacedFileOwnerType } from '@prisma/client';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { calendarDateOf } from '../../common/rules/calendar';
import { PrismaService } from '../../database/prisma.service';
import { UploadedFilesService } from '../../storage/uploaded-files.service';
import { PermissionsService } from '../access-control/permissions.service';
import { ApprovalsService } from '../approvals/approvals.service';
import { CatalogueUsageService } from '../journal/catalogue-usage.service';
import { composeYearDefaults } from './fiscal-year.rules';
import {
  FISCAL_YEAR_SELECT,
  IFiscalYearDetailRow,
  IFiscalYearViewRow,
  toDay,
  toFiscalYearView,
} from './fiscal-year.view';

/** The years are always those of the working company (UC 4.3 bước 1), which a caller has. */
export const workingCompanyOf = (user: IAuthUser): string => {
  if (user.activeCompanyId === null) {
    throw new ForbiddenException('No working company');
  }
  return user.activeCompanyId;
};

/**
 * "Năm và kỳ" (FIN-02 UC 4.3 bước 1, 3, 7): the years of the working company and the periods of
 * one. A company has a handful of years: they are read whole, the first one found among them.
 */
@Injectable()
export class FiscalYearReadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissions: PermissionsService,
    private readonly approvals: ApprovalsService,
    private readonly files: UploadedFilesService,
    private readonly usage: CatalogueUsageService,
  ) {}

  /** The newest year first. */
  async findAll(
    user: IAuthUser,
    { status }: IFiscalYearListFilter,
  ): Promise<IFiscalYearDetailRow[]> {
    const years = await this.findYears(user);
    return status === undefined ? years : years.filter((year) => year.status === status);
  }

  /** A year of another company is not found. */
  async findOne(user: IAuthUser, id: string): Promise<IFiscalYearDetailRow> {
    const year = (await this.findYears(user)).find((row) => row.id === id);
    if (!year) {
      throw new NotFoundException('Fiscal year not found');
    }
    return year;
  }

  /** Bước 3, 3a. "Today" is the day it is in Viet Nam. */
  async findDefaults(user: IAuthUser): Promise<IFiscalYearDefaults> {
    const companyId = workingCompanyOf(user);
    const years = await this.prisma.fiscalYear.findMany({
      where: { companyId },
      select: { year: true, startDate: true, endDate: true },
    });
    const spans = years.map((year) => ({
      year: year.year,
      startDate: toDay(year.startDate),
      endDate: toDay(year.endDate),
    }));
    return {
      ...composeYearDefaults(spans, calendarDateOf(new Date())),
      canChooseFirstPeriod: await this.permissions.holdsRole(
        user.id,
        companyId,
        ECompanyRole.ChiefAccountant,
      ),
    };
  }

  /** 3c, QT-87 c: what waits for the CEO and the statements files replaced, for each year. */
  private async findYears(user: IAuthUser): Promise<IFiscalYearDetailRow[]> {
    const years = await this.findYearViews(workingCompanyOf(user));
    const ids = years.map(({ id }) => id);
    const [pending, replaced] = await Promise.all([
      this.approvals.findPending(this.prisma, EApprovalTargetType.FiscalYear, ids),
      this.prisma.replacedFile.findMany({
        where: { ownerType: ReplacedFileOwnerType.FISCAL_YEAR, ownerId: { in: ids } },
        orderBy: { replacedAt: 'desc' },
        select: {
          ownerId: true,
          replacedAt: true,
          file: { select: { id: true, fileName: true, sizeBytes: true } },
        },
      }),
    ]);
    const askedFiles = await this.files.findRefs(
      this.prisma,
      pending.flatMap(({ data }) => (typeof data.fsFileId === 'string' ? [data.fsFileId] : [])),
    );
    const pendingOf = (year: IFiscalYearViewRow): IPendingStatementsChange | null => {
      const request = pending.find(({ targetKey }) => targetKey === year.id);
      if (!request) {
        return null;
      }
      const { fsIssuedOn, fsFileId } = request.data;
      return {
        requestId: request.id,
        fsIssuedOn: typeof fsIssuedOn === 'string' ? fsIssuedOn : null,
        // Only a new file is named: the date may change alone.
        fsFile:
          fsFileId === year.fsFile?.id
            ? null
            : (askedFiles.find(({ id }) => id === fsFileId) ?? null),
        requesterName: request.requesterName,
        canWithdraw: request.requesterId === user.id,
      };
    };
    return years.map((year) => ({
      ...year,
      pendingStatementsChange: pendingOf(year),
      replacedFsFiles: replaced
        .filter(({ ownerId }) => ownerId === year.id)
        .map(({ file, replacedAt }) => ({ ...file, replacedAt: replacedAt.toISOString() })),
    }));
  }

  private async findYearViews(companyId: string): Promise<IFiscalYearViewRow[]> {
    const [company, years, withEntry] = await Promise.all([
      this.prisma.company.findUnique({
        where: { id: companyId },
        select: { firstPeriodStart: true },
      }),
      this.prisma.fiscalYear.findMany({
        where: { companyId },
        orderBy: { startDate: 'desc' },
        select: FISCAL_YEAR_SELECT,
      }),
      this.usage.findYearsWithEntry(this.prisma, companyId),
    ]);
    const first = {
      id: years.at(-1)?.id ?? null,
      firstPeriodStart: company?.firstPeriodStart ?? null,
    };
    return years.map((year) => toFiscalYearView(year, first, withEntry.has(year.id)));
  }
}
