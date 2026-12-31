import { EAuditRecordAccess, EAuditSource } from '@finny/shared';
import { z } from 'zod';

import { paginatedSchema } from '@/lib';

import type {
  IAuditLogDetail,
  IAuditLogFilterOptions,
  IAuditLogRow,
  IAuditValueRow,
} from '@finny/shared';

const rowShape = {
  seq: z.number(),
  occurredAt: z.string(),
  companyId: z.string().nullable(),
  companyName: z.string().nullable(),
  actorId: z.string().nullable(),
  actorName: z.string().nullable(),
  action: z.string(),
  module: z.string().nullable(),
  objectType: z.string(),
  objectId: z.string().nullable(),
  objectLabel: z.string().nullable(),
};

export const auditLogRowSchema = z.object(rowShape) satisfies z.ZodType<IAuditLogRow>;

export const auditLogPageSchema = paginatedSchema(auditLogRowSchema);

const auditValueSchema = z.union([z.string(), z.number(), z.boolean()]).nullable();

const auditValueRowSchema = z.object({
  key: z.string(),
  before: auditValueSchema,
  after: auditValueSchema,
  isChanged: z.boolean(),
}) satisfies z.ZodType<IAuditValueRow>;

export const auditLogDetailSchema = z.object({
  ...rowShape,
  relatedCompanyNames: z.array(z.string()),
  ip: z.string().nullable(),
  userAgent: z.string().nullable(),
  traceId: z.string().nullable(),
  source: z.enum(EAuditSource),
  values: z.array(auditValueRowSchema).nullable(),
  areValuesHidden: z.boolean(),
  recordAccess: z.enum(EAuditRecordAccess),
}) satisfies z.ZodType<IAuditLogDetail>;

export const auditLogFilterOptionsSchema = z.object({
  companies: z.array(z.object({ id: z.string(), name: z.string() })),
  actors: z.array(z.object({ id: z.string(), name: z.string(), isLocked: z.boolean() })),
  objectTypes: z.array(z.string()),
}) satisfies z.ZodType<IAuditLogFilterOptions>;
