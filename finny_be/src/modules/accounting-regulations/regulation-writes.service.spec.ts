import {
  EApiErrorCode,
  ERegulationTopic,
  EStoredFilePurpose,
  IRegulationInput,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { UploadedFilesService } from '../../storage/uploaded-files.service';
import { RecordVersionsService } from '../access-control/record-versions.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { RegulationReadsService } from './regulation-reads.service';
import { RegulationWritesService } from './regulation-writes.service';

const day = (date: string): Date => new Date(`${date}T00:00:00Z`);
const READ_AT = '2027-01-12T03:05:00.000Z';
const user = { id: 'ktt', activeCompanyId: 'hl' } as IAuthUser;
const context = {} as IAuditContext;
const input: IRegulationInput = {
  documentNo: '01/2027/QC-HL',
  issuedOn: '2026-01-02',
  appliesFrom: '2026-01-02',
  topic: ERegulationTopic.Account,
  content: 'Mở tài khoản chi tiết 64171',
  signedFileId: null,
};
const row = {
  id: 'qc-1',
  companyId: 'hl',
  documentNo: '01/2027/QC-HL',
  issuedOn: day('2026-01-02'),
  appliesFrom: day('2026-01-02'),
  topic: ERegulationTopic.Account,
  content: 'Mở tài khoản chi tiết 64171',
  signedFileId: 'f-old',
  updatedAt: new Date(READ_AT),
};

describe('RegulationWritesService', () => {
  const tx = {
    accountingRegulation: { create: jest.fn(), update: jest.fn(), delete: jest.fn() },
    replacedFile: { create: jest.fn() },
  };
  const prisma = {
    serializable: jest.fn((run: (client: typeof tx) => Promise<unknown>) => run(tx)),
    company: { findUniqueOrThrow: jest.fn().mockResolvedValue({ name: 'Hoàn Long' }) },
  };
  const files = { attach: jest.fn() };
  const auditLog = { record: jest.fn() };
  const versions = { assertFresh: jest.fn(), settleMissing: jest.fn() };
  const reads = { findRowIfAny: jest.fn(), findReferences: jest.fn(), findView: jest.fn() };
  const service = new RegulationWritesService(
    prisma as unknown as PrismaService,
    files as unknown as UploadedFilesService,
    auditLog as unknown as AuditLogService,
    reads as unknown as RegulationReadsService,
    versions as unknown as RecordVersionsService,
  );
  const failureOf = async (promise: Promise<unknown>): Promise<AppException | undefined> => {
    try {
      await promise;
      return undefined;
    } catch (error) {
      if (error instanceof AppException) {
        return error;
      }
      throw error;
    }
  };
  const noReferences = { policyCount: 0, accountCodes: [] };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.company.findUniqueOrThrow.mockResolvedValue({ name: 'Hoàn Long' });
    files.attach.mockResolvedValue(true);
    versions.assertFresh.mockResolvedValue('write');
    reads.findRowIfAny.mockResolvedValue(row);
    reads.findReferences.mockResolvedValue(noReferences);
    reads.findView.mockResolvedValue({ id: 'qc-1' });
    tx.accountingRegulation.create.mockResolvedValue({ ...row, signedFileId: null });
  });

  describe('create', () => {
    it('H02: keeps the regulation of the working company and logs it', async () => {
      await service.create(user, { ...input, signedFileId: 'f-new' }, context);

      expect(files.attach).toHaveBeenCalledWith(tx, ['f-new'], {
        uploadedById: 'ktt',
        companyId: 'hl',
        purpose: EStoredFilePurpose.AccountingRegulation,
      });
      expect(tx.accountingRegulation.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            companyId: 'hl',
            documentNo: '01/2027/QC-HL',
            issuedOn: day('2026-01-02'),
            signedFileId: 'f-new',
          }) as unknown,
        }),
      );
      expect(auditLog.record).toHaveBeenCalledTimes(1);
    });

    it('R02 (3c): an empty content is refused before anything is written', async () => {
      const failure = await failureOf(service.create(user, { ...input, content: ' ' }, context));

      expect(failure?.code).toBe(EApiErrorCode.FieldsRejected);
      expect(prisma.serializable).not.toHaveBeenCalled();
    });

    it('R01, R67, E06 (3a): a number taken in the company, even by a parallel save, is named with it', async () => {
      prisma.serializable.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('unique', { code: 'P2002', clientVersion: 'x' }),
      );

      const failure = await failureOf(
        service.create(user, { ...input, documentNo: ' 01/2027/QC-HL ' }, context),
      );

      expect(failure?.code).toBe(EApiErrorCode.FieldsRejected);
      expect(failure?.fieldErrors).toEqual([
        {
          field: 'documentNo',
          code: EApiErrorCode.RegulationDocumentNoTaken,
          mentions: ['01/2027/QC-HL', 'Hoàn Long'],
        },
      ]);
    });

    it('a file uploaded by someone else, or held by a record, is not taken', async () => {
      files.attach.mockResolvedValue(false);

      const failure = await failureOf(
        service.create(user, { ...input, signedFileId: 'f-x' }, context),
      );

      expect(failure?.code).toBe(EApiErrorCode.RegulationFileNotAttachable);
      expect(tx.accountingRegulation.create).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('H05: a referenced regulation takes a new file, the old one kept as replaced', async () => {
      reads.findReferences.mockResolvedValue({ policyCount: 1, accountCodes: [] });

      await service.update(
        user,
        'qc-1',
        { ...input, content: 'Nội dung mới', signedFileId: 'f-new', expectedUpdatedAt: READ_AT },
        context,
      );

      expect(tx.replacedFile.create).toHaveBeenCalledWith({
        data: { ownerType: 'REGULATION', ownerId: 'qc-1', fileId: 'f-old', replacedById: 'ktt' },
      });
      const [[, , entry]] = auditLog.record.mock.calls as [[unknown, unknown, { after: object }]];
      expect(entry.after).toMatchObject({ isReferenced: true, signedFileId: 'f-new' });
    });

    it('H04: an unreferenced regulation keeping its file writes no replaced file', async () => {
      await service.update(
        user,
        'qc-1',
        { ...input, signedFileId: 'f-old', expectedUpdatedAt: READ_AT },
        context,
      );

      expect(files.attach).not.toHaveBeenCalled();
      expect(tx.replacedFile.create).not.toHaveBeenCalled();
      expect(tx.accountingRegulation.update).toHaveBeenCalled();
    });

    it('R10 (QT-93 h): the number of a referenced regulation does not change', async () => {
      reads.findReferences.mockResolvedValue({ policyCount: 0, accountCodes: ['4132'] });

      const failure = await failureOf(
        service.update(
          user,
          'qc-1',
          { ...input, documentNo: '02/2027/QC-HL', expectedUpdatedAt: READ_AT },
          context,
        ),
      );

      expect(failure?.code).toBe(EApiErrorCode.RegulationFieldLocked);
      expect(tx.accountingRegulation.update).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('H06: deletes an unreferenced regulation and logs it', async () => {
      await service.remove(user, 'qc-1', READ_AT, context);

      expect(tx.accountingRegulation.delete).toHaveBeenCalledWith({ where: { id: 'qc-1' } });
      expect(auditLog.record).toHaveBeenCalledTimes(1);
    });

    it('R09 (issue #27): an unlocked account keeps it', async () => {
      reads.findReferences.mockResolvedValue({ policyCount: 0, accountCodes: ['4132'] });

      const failure = await failureOf(service.remove(user, 'qc-1', READ_AT, context));

      expect(failure?.code).toBe(EApiErrorCode.RegulationReferencedByAccount);
      expect(failure?.mentions).toEqual(['01/2027/QC-HL', '4132']);
      expect(tx.accountingRegulation.delete).not.toHaveBeenCalled();
    });
  });
});
