import {
  ECatalogStatus,
  ECompanyStatus,
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EPartnerStatus,
  EPermissionAction,
  hasPermission,
  ICodedRef,
  IPartnerAppliedSetting,
  IPartnerCompanySetting,
  IPartnerCompanySettingValues,
  IPartnerOldBalance,
} from '@finny/shared';
import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { PartnerEntriesService } from '../journal/partner-entries.service';
import { UpdatePartnerCompanySettingDto } from './dto/update-partner-company-setting.dto';
import { PartnerAccessService } from './partner-access.service';
import { findAccountMoves, isLeftBehind, toAppliedAccountCodes } from './partner-account.rules';
import {
  diffAuditValues,
  PARTNER_COMPANY_SETTING_AUDIT_SELECT,
  PartnerAuditService,
  partnerAuditEntry,
  toSettingAuditValues,
} from './partner-audit.service';
import { TCreditDays, toAppliedCreditDays } from './partner-credit-days.rules';
import { partnerOldBalanceLeftError } from './partner-errors';
import { isAlreadySaved } from './partner-repeats';
import { LIVE_PARTNER } from './partner-scope';
import { PartnerVersionsService } from './partner-versions.service';

/** What a company's empty field falls back to (QT-09 b): the partner's own credit days. */
const PARTNER_DEFAULTS_SELECT = {
  status: true,
  receivableCreditDays: true,
  payableCreditDays: true,
} as const satisfies Prisma.PartnerSelect;

const COMPANY_SELECT = { id: true, code: true, name: true, status: true } as const;

const SETTING_SELECT = {
  id: true,
  ...PARTNER_COMPANY_SETTING_AUDIT_SELECT,
  updatedAt: true,
} as const;

type TSettingRow = Prisma.PartnerCompanySettingGetPayload<{ select: typeof SETTING_SELECT }>;

/** Each field named: the row carries the partner and the company besides. */
const toSavedValues = (row: TSettingRow): IPartnerCompanySettingValues => ({
  receivableAccountCode: row.receivableAccountCode,
  payableAccountCode: row.payableAccountCode,
  creditLimit: row.creditLimit === null ? null : row.creditLimit.toString(),
  receivableCreditDays: row.receivableCreditDays,
  payableCreditDays: row.payableCreditDays,
});

/**
 * QT-09 b, QT-10 a: what applies to the partner at a company. Each value the company saved, else
 * 131 or 331, the partner's own credit days, and no limit.
 */
export const toAppliedSetting = (
  saved: IPartnerCompanySettingValues | null,
  partner: TCreditDays,
): IPartnerAppliedSetting => ({
  ...toAppliedAccountCodes(saved),
  creditLimit: saved?.creditLimit ?? null,
  ...toAppliedCreditDays(saved, partner),
});

/** "Thiết lập theo pháp nhân" of the partner page (UC 4.3 step 2, UC 4.7). */
@Injectable()
export class PartnerCompanySettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissions: PermissionsService,
    private readonly access: PartnerAccessService,
    private readonly audit: PartnerAuditService,
    private readonly versions: PartnerVersionsService,
    private readonly entries: PartnerEntriesService,
  ) {}

  /**
   * A row per company where the caller may see the directory (QT-19 b, h), in the order of the
   * codes. A company that stopped keeps its row, to be read only (UC 4.7 step 1).
   */
  async findAll(partnerId: string, user: IAuthUser): Promise<IPartnerCompanySetting[]> {
    const partner = await this.prisma.partner.findUnique({
      where: { id: partnerId, ...LIVE_PARTNER },
      select: { ...PARTNER_DEFAULTS_SELECT, companySettings: { select: SETTING_SELECT } },
    });
    if (!partner) {
      throw new NotFoundException('Partner not found');
    }
    const companies = await this.prisma.company.findMany({
      select: COMPANY_SELECT,
      orderBy: { code: 'asc' },
    });
    const held = await Promise.all(
      companies.map(({ id }) => this.permissions.findHeld(user.id, id)),
    );
    const isAdministrator = await this.access.isAdministrator(user.id);
    return companies.flatMap(({ status, ...company }, index) => {
      const cells = held[index] ?? [];
      if (!hasPermission(cells, EAuditModule.Fin03, EPermissionAction.View)) {
        return [];
      }
      const row = partner.companySettings.find(({ companyId }) => companyId === company.id);
      const saved = row ? toSavedValues(row) : null;
      const isCompanyActive = status === ECompanyStatus.Active;
      return [
        {
          company,
          isCompanyActive,
          saved,
          updatedAt: row ? row.updatedAt.toISOString() : null,
          applied: toAppliedSetting(saved, partner),
          canUpdate:
            hasPermission(cells, EAuditModule.Fin03, EPermissionAction.Update) &&
            !isAdministrator &&
            isCompanyActive &&
            partner.status !== EPartnerStatus.Merged,
        },
      ];
    });
  }

  /**
   * Bảng 4.7 fields 2 and 3: the accounts to choose from at the company, by code: those in use of the
   * whole group and its own. One that others were opened under may be chosen too (3a, 3b).
   */
  async findAccounts(companyId: string): Promise<ICodedRef[]> {
    return this.prisma.account.findMany({
      where: { status: ECatalogStatus.Active, OR: [{ companyId: null }, { companyId }] },
      orderBy: { code: 'asc' },
      select: { id: true, code: true, name: true },
    });
  }

  /**
   * UC 4.7: what the company sets for the partner, once the caller's cell at that company is
   * checked (QT-19 b). A field left out takes the default; every field empty removes the setting.
   * It applies to vouchers posted after it is saved (QT-10 b): leaving an account the partner has a
   * balance on is asked about first (3d).
   */
  async update(
    partnerId: string,
    companyId: string,
    dto: UpdatePartnerCompanySettingDto,
    context: IAuditContext,
  ): Promise<IPartnerCompanySetting> {
    const values = {
      receivableAccountCode: dto.receivableAccountCode ?? null,
      payableAccountCode: dto.payableAccountCode ?? null,
      // As the database gives it back: "0001000" is the limit saved as 1000.
      creditLimit: dto.creditLimit ? new Prisma.Decimal(dto.creditLimit).toString() : null,
      receivableCreditDays: dto.receivableCreditDays ?? null,
      payableCreditDays: dto.payableCreditDays ?? null,
    };
    const isEmpty = Object.values(values).every((value) => value === null);
    return this.prisma.serializable(async (tx) => {
      const partner = await tx.partner.findUnique({
        where: { id: partnerId, ...LIVE_PARTNER },
        select: { id: true, code: true, ...PARTNER_DEFAULTS_SELECT },
      });
      if (!partner) {
        return this.versions.refuseMissingPartner(tx, partnerId, context);
      }
      if (partner.status === EPartnerStatus.Merged) {
        throw await this.versions.mergedPartnerError(tx, partnerId);
      }
      const found = await tx.company.findUnique({
        where: { id: companyId },
        select: COMPANY_SELECT,
      });
      if (!found) {
        throw new NotFoundException('Company not found');
      }
      const { status, ...company } = found;
      if (status !== ECompanyStatus.Active) {
        throw new AppException(
          HttpStatus.CONFLICT,
          EApiErrorCode.CompanyInactive,
          'The company is not active',
        );
      }
      const where = { partnerId_companyId: { partnerId, companyId } };
      const before = await tx.partnerCompanySetting.findUnique({ where, select: SETTING_SELECT });
      const present = (row: TSettingRow | null): IPartnerCompanySetting => {
        const saved = row && toSavedValues(row);
        return {
          company,
          isCompanyActive: true,
          saved,
          updatedAt: row && row.updatedAt.toISOString(),
          applied: toAppliedSetting(saved, partner),
          canUpdate: true,
        };
      };
      const isSaved = before ? isAlreadySaved(toSavedValues(before), values) : isEmpty;
      await this.versions.assertSettingFresh(
        tx,
        { partner, company, row: before },
        { expectedUpdatedAt: dto.expectedUpdatedAt, context },
        isSaved,
      );
      if (isSaved) {
        return present(before);
      }
      if (dto.acknowledgeOldBalances !== true) {
        const moves = findAccountMoves(before, values);
        await this.assertNothingLeft(tx, { partnerId, companyId }, moves);
      }
      const entry = (
        action: EAuditAction,
        id: string,
        logged: { before?: Record<string, unknown>; after?: Record<string, unknown> },
      ) =>
        partnerAuditEntry(action, EAuditObjectType.PartnerCompanySetting, id, {
          companyId,
          ...logged,
        });
      if (before && isEmpty) {
        await tx.partnerCompanySetting.delete({ where: { id: before.id } });
        await this.audit.record(
          tx,
          context,
          entry(EAuditAction.Delete, before.id, { before: toSettingAuditValues(before) }),
        );
        return present(null);
      }
      const after = await tx.partnerCompanySetting.upsert({
        where,
        create: { partnerId, companyId, ...values },
        update: values,
        select: SETTING_SELECT,
      });
      if (!before) {
        await this.audit.record(
          tx,
          context,
          entry(EAuditAction.Create, after.id, { after: toSettingAuditValues(after) }),
        );
      } else {
        const changed = diffAuditValues(toSettingAuditValues(before), toSettingAuditValues(after));
        if (changed) {
          await this.audit.record(tx, context, entry(EAuditAction.Update, after.id, changed));
        }
      }
      return present(after);
    });
  }

  /** 3d. The books are read only when an account changes. */
  private async assertNothingLeft(
    tx: Prisma.TransactionClient,
    place: { partnerId: string; companyId: string },
    moves: readonly IPartnerOldBalance[],
  ): Promise<void> {
    if (moves.length === 0) {
      return;
    }
    const openAccountCodes = await this.entries.findOpenAccountCodes(tx, place);
    const left = moves.filter((move) => isLeftBehind(move, openAccountCodes));
    if (left.length > 0) {
      throw partnerOldBalanceLeftError(left);
    }
  }
}
