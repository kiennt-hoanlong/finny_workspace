import {
  EEntryImportFaultCode,
  IEntryImportSkippedDocument,
  TEntryImportParams,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { z } from 'zod';

/** What a sentence quotes, as the JSON columns of an import and of its marks have it. */
export const importParamsSchema: z.ZodType<TEntryImportParams> = z.record(
  z.string(),
  z.union([z.string(), z.number(), z.null(), z.array(z.string())]),
);

/** A document of the file as the import keeps it: whether it says what people are paid too. */
const keptDocumentShape = {
  rowNos: z.array(z.number()),
  totalAmount: z.number().nullable(),
  hasPay: z.boolean(),
};

const skippedDocumentsSchema = z.array(
  z.object({
    ...keptDocumentShape,
    documentNumber: z.string().nullable(),
    faults: z.array(
      z.object({
        rowNo: z.number(),
        code: z.enum(EEntryImportFaultCode),
        params: importParamsSchema,
      }),
    ),
  }),
);

const mergedDocumentsSchema = z.array(
  z.object({
    ...keptDocumentShape,
    documentNumber: z.string(),
    /** The draft that took its rows, which may be gone by now. */
    journalEntryId: z.string(),
  }),
);

export interface IKeptSkippedDocument extends IEntryImportSkippedDocument {
  hasPay: boolean;
}

export type TKeptMergedDocument = z.infer<typeof mergedDocumentsSchema>[number];

export const readSkippedDocuments = (saved: Prisma.JsonValue): IKeptSkippedDocument[] =>
  skippedDocumentsSchema.parse(saved);

export const readMergedDocuments = (saved: Prisma.JsonValue): TKeptMergedDocument[] =>
  mergedDocumentsSchema.parse(saved);

/** A JSON column takes plain objects: an interface has no index signature. */
export const toJsonRows = (rows: readonly object[]): Prisma.InputJsonArray =>
  rows.map((row): Prisma.InputJsonObject => ({ ...row }));
