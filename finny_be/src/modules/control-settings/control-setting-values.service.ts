import { EControlSettingKey, findControlSettingDefinition } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/** A setting as it stands: the value in force, and when it was saved (`null`: never). */
export interface ICurrentSetting {
  value: number;
  updatedAt: Date | null;
}

/**
 * The value in force of a control parameter or CEO option of a company (QT-82 c, QT-88 e): the
 * one saved, or the one set at installation when the company never changed it. Read with the
 * caller's client, so a transaction reads it in itself.
 */
@Injectable()
export class ControlSettingValuesService {
  async findValue(
    client: Prisma.TransactionClient,
    companyId: string,
    key: EControlSettingKey,
  ): Promise<number> {
    const row = await client.companyControlSetting.findUnique({
      where: { companyId_key: { companyId, key } },
      select: { value: true },
    });
    return row ? Number(row.value) : findControlSettingDefinition(key).defaultValue;
  }

  /** The value in force with its version, from one row: what an edit is made from (2.3 dòng 6). */
  async findCurrent(
    client: Prisma.TransactionClient,
    companyId: string,
    key: EControlSettingKey,
  ): Promise<ICurrentSetting> {
    const row = await client.companyControlSetting.findUnique({
      where: { companyId_key: { companyId, key } },
      select: { value: true, updatedAt: true },
    });
    return row
      ? { value: Number(row.value), updatedAt: row.updatedAt }
      : { value: findControlSettingDefinition(key).defaultValue, updatedAt: null };
  }

  /** Bảng 4.7e dòng 2: "Số ngày nhắc lại" of each company, for the reminder jobs. */
  async findReminderDays(
    client: Prisma.TransactionClient,
    companyIds: readonly string[],
  ): Promise<Map<string, number>> {
    const key = EControlSettingKey.ReminderIntervalDays;
    const rows = await client.companyControlSetting.findMany({
      where: { companyId: { in: [...companyIds] }, key },
      select: { companyId: true, value: true },
    });
    const saved = new Map(rows.map((row) => [row.companyId, Number(row.value)]));
    const fallback = findControlSettingDefinition(key).defaultValue;
    return new Map(companyIds.map((id) => [id, saved.get(id) ?? fallback]));
  }
}
