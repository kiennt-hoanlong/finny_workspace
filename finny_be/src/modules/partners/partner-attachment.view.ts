import {
  EAuditAction,
  EAuditObjectType,
  ERecordFileCategory,
  IPartnerAttachment,
  IPartnerFileDuplicate,
  IUploadedPartnerFile,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { partnerAuditEntry, TAuditValues } from './partner-audit.service';

/** The views below before they are written as JSON, where the dates become strings. */
export interface IPartnerAttachmentView extends Omit<
  IPartnerAttachment,
  'uploadedAt' | 'updatedAt'
> {
  uploadedAt: Date;
  updatedAt: Date;
}

export interface IPartnerFileDuplicateView extends Omit<IPartnerFileDuplicate, 'uploadedAt'> {
  uploadedAt: Date;
}

export interface IUploadedPartnerFileView extends Omit<IUploadedPartnerFile, 'duplicateOf'> {
  duplicateOf: IPartnerFileDuplicateView | null;
}

export const PARTNER_ATTACHMENT_VIEW_SELECT = {
  id: true,
  category: true,
  note: true,
  updatedAt: true,
  storedFile: {
    select: {
      id: true,
      fileName: true,
      sizeBytes: true,
      uploadedAt: true,
      uploadedBy: { select: { id: true, name: true } },
      _count: { select: { partnerAttachments: true } },
    },
  },
} as const satisfies Prisma.PartnerAttachmentSelect;

export type TPartnerAttachmentRow = Prisma.PartnerAttachmentGetPayload<{
  select: typeof PARTNER_ATTACHMENT_VIEW_SELECT;
}>;

/** As they were attached: those a merge brought keep the moment they were attached at. */
export const PARTNER_ATTACHMENT_ORDER = [
  { attachedAt: 'asc' },
  { id: 'asc' },
] as const satisfies Prisma.PartnerAttachmentOrderByWithRelationInput[];

const CATEGORIES: ReadonlySet<string> = new Set(Object.values(ERecordFileCategory));

const isCategory = (value: string): value is ERecordFileCategory => CATEGORIES.has(value);

/** `entryCounts`: how many entries hold each file, by its id. */
export const toPartnerAttachmentView = (
  { storedFile, category, ...link }: TPartnerAttachmentRow,
  entryCounts: ReadonlyMap<string, number>,
): IPartnerAttachmentView => ({
  id: link.id,
  fileName: storedFile.fileName,
  sizeBytes: storedFile.sizeBytes,
  category: category !== null && isCategory(category) ? category : null,
  note: link.note,
  uploadedBy: storedFile.uploadedBy,
  uploadedAt: storedFile.uploadedAt,
  recordCount: storedFile._count.partnerAttachments + (entryCounts.get(storedFile.id) ?? 0),
  updatedAt: link.updatedAt,
});

/** What the log keeps of a file attached to a partner. */
export const PARTNER_ATTACHMENT_AUDIT_SELECT = {
  id: true,
  partnerId: true,
  storedFileId: true,
  category: true,
  note: true,
} as const satisfies Prisma.PartnerAttachmentSelect;

type TPartnerAttachmentAuditRow = Prisma.PartnerAttachmentGetPayload<{
  select: typeof PARTNER_ATTACHMENT_AUDIT_SELECT;
}>;

/** "Gắn tệp" or "Gỡ tệp": the line of a file put on a partner, or taken off it. */
export const partnerAttachmentAuditEntry = (
  action: typeof EAuditAction.Create | typeof EAuditAction.Delete,
  { id, ...values }: TPartnerAttachmentAuditRow,
): IAuditEntry =>
  partnerAuditEntry(action, EAuditObjectType.PartnerAttachment, id, {
    [action === EAuditAction.Create ? 'after' : 'before']: values satisfies TAuditValues,
  });
