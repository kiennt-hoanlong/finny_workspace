import {
  EApiErrorCode,
  EAuditAction,
  IUpdateVoucherAttachmentRuleInput,
  IVoucherAttachmentRule,
  IVoucherAttachmentRuleCreateInput,
} from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { calendarDateOf } from '../../common/rules/calendar';
import { fromDateColumn, toDateColumn } from '../../database/date-column';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { VoucherTypeVersionsService } from './voucher-type-versions.service';
import { composeAttachmentRuleEntry, voucherTypeConflict } from './voucher-type.errors';
import { nextRequiredSince } from './voucher-type.rules';
import { ATTACHMENT_RULE_SELECT, toAttachmentRuleView } from './voucher-type.view';

const toColumn = (date: string | null): Date | null => (date === null ? null : toDateColumn(date));

/**
 * "Quy định" of a voucher type (FIN-02 UC 4.10 bước 4 to 6, QT-46): the shared rule and one rule
 * of its own per company, kept unique by the index on (type, company). Turning "Cần đính kèm" on
 * dates the rule today in Vietnam, so FIN-13 asks the file only of documents from that day (QT-46 e).
 */
@Injectable()
export class VoucherAttachmentRulesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditLogService,
    private readonly versions: VoucherTypeVersionsService,
  ) {}

  /** Bước 5, 6; 5a when the company has one already (E17). */
  async create(
    voucherTypeId: string,
    input: IVoucherAttachmentRuleCreateInput,
    context: IAuditContext,
  ): Promise<IVoucherAttachmentRule> {
    const [type, company] = await Promise.all([
      this.prisma.voucherType.findUnique({ where: { id: voucherTypeId }, select: { name: true } }),
      this.prisma.company.findUnique({ where: { id: input.companyId }, select: { name: true } }),
    ]);
    if (!type) {
      throw new NotFoundException('Voucher type not found');
    }
    if (!company) {
      throw new NotFoundException('Company not found');
    }
    const requiredSince = nextRequiredSince(null, input.attachmentRequired, this.today());
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.voucherAttachmentRule.create({
          data: {
            voucherTypeId,
            companyId: input.companyId,
            attachmentRequired: input.attachmentRequired,
            note: input.note,
            requiredSince: toColumn(requiredSince),
          },
          select: ATTACHMENT_RULE_SELECT,
        });
        await this.auditLog.record(
          tx,
          context,
          composeAttachmentRuleEntry(EAuditAction.Create, row, null, {
            voucherTypeId,
            attachmentRequired: row.attachmentRequired,
            note: row.note,
            requiredSince,
          }),
        );
        return toAttachmentRuleView(row);
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw voucherTypeConflict(EApiErrorCode.VoucherAttachmentRuleTaken, [
          company.name,
          type.name,
        ]);
      }
      throw error;
    }
  }

  /**
   * Bước 4: the shared rule or a company's own. A save sent again by whoever made it writes nothing
   * (FIN-01 mục 6 dòng 7).
   */
  async update(
    voucherTypeId: string,
    ruleId: string,
    { expectedUpdatedAt, attachmentRequired, note }: IUpdateVoucherAttachmentRuleInput,
    context: IAuditContext,
  ): Promise<IVoucherAttachmentRule> {
    return this.prisma.serializable(async (tx) => {
      const rule = await this.versions.findRule(tx, { voucherTypeId, ruleId }, context);
      const verdict = await this.versions.assertRuleFresh(
        tx,
        rule,
        expectedUpdatedAt,
        context,
        attachmentRequired === rule.attachmentRequired && note === rule.note,
      );
      if (verdict === 'repeat') {
        return toAttachmentRuleView(rule);
      }
      const before = {
        attachmentRequired: rule.attachmentRequired,
        note: rule.note,
        requiredSince: rule.requiredSince && fromDateColumn(rule.requiredSince),
      };
      const after = {
        attachmentRequired,
        note,
        requiredSince: nextRequiredSince(before, attachmentRequired, this.today()),
      };
      const row = await tx.voucherAttachmentRule.update({
        where: { id: ruleId },
        data: { ...after, requiredSince: toColumn(after.requiredSince) },
        select: ATTACHMENT_RULE_SELECT,
      });
      await this.auditLog.record(
        tx,
        context,
        composeAttachmentRuleEntry(EAuditAction.Update, row, before, after),
      );
      return toAttachmentRuleView(row);
    });
  }

  /** Luồng xóa bước 3: the company goes back to the shared rule, which itself stays. */
  async remove(
    voucherTypeId: string,
    ruleId: string,
    expectedUpdatedAt: string,
    context: IAuditContext,
  ): Promise<void> {
    await this.prisma.serializable(async (tx) => {
      const rule = await this.versions.findRuleToDelete(tx, { voucherTypeId, ruleId }, context);
      if (!rule) {
        return;
      }
      await this.versions.assertRuleFresh(tx, rule, expectedUpdatedAt, context);
      if (rule.companyId === null) {
        throw voucherTypeConflict(EApiErrorCode.VoucherAttachmentRuleShared);
      }
      await tx.voucherAttachmentRule.delete({ where: { id: ruleId } });
      await this.auditLog.record(
        tx,
        context,
        composeAttachmentRuleEntry(
          EAuditAction.Delete,
          rule,
          { voucherTypeId, attachmentRequired: rule.attachmentRequired, note: rule.note },
          null,
        ),
      );
    });
  }

  /** QT-46 e: the day in Vietnam. */
  private today(): string {
    return calendarDateOf(new Date());
  }
}
