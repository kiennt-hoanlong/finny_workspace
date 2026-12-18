import {
  APPROVAL_REASON_MAX_LENGTH,
  EApprovalRequestKind,
  EApprovalRequestStatus,
  EApprovalTargetType,
} from '@finny/shared';
import { z } from 'zod';

import type { IApprovalRequest } from '@finny/shared';

const personSchema = z.object({ id: z.string(), fullName: z.string() });

export const approvalRequestSchema = z.object({
  id: z.string(),
  company: z.object({ id: z.string(), code: z.string(), name: z.string() }).nullable(),
  kind: z.enum(EApprovalRequestKind),
  targetType: z.enum(EApprovalTargetType),
  targetLabel: z.string(),
  targetId: z.string().nullable(),
  changes: z.array(
    z.object({ field: z.string(), before: z.string().nullable(), after: z.string().nullable() }),
  ),
  reason: z.string().nullable(),
  evidenceFiles: z.array(z.object({ id: z.string(), fileName: z.string() })),
  requester: personSchema,
  requestedAt: z.string(),
  status: z.enum(EApprovalRequestStatus),
  decidedBy: personSchema.nullable(),
  decidedAt: z.string().nullable(),
  decisionNote: z.string().nullable(),
  isCompanyInactive: z.boolean(),
  rights: z.object({ canDecide: z.boolean(), canWithdraw: z.boolean() }),
}) satisfies z.ZodType<IApprovalRequest>;

export const approvalListSchema = z.array(approvalRequestSchema);

/**
 * The reason of the send dialog (FIN-21 4.9 bước 2): required, blanks alone count as empty, at
 * most 500 characters. Messages are keys of the `approval` namespace.
 */
export const approvalReasonSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(1, 'error.reasonRequired')
    .max(APPROVAL_REASON_MAX_LENGTH, 'error.APPROVAL_REASON_TOO_LONG'),
});

export type TApprovalReasonValues = z.input<typeof approvalReasonSchema>;

/** 6b: the note of a rejection is required (QT-37.5). */
export const approvalNoteSchema = z.object({
  note: z.string().trim().min(1, 'error.APPROVAL_NOTE_REQUIRED'),
});

export type TApprovalNoteValues = z.input<typeof approvalNoteSchema>;
