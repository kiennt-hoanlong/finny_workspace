import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { detectDocumentType } from '../../storage/document-type';
import { FileStorageService } from '../../storage/file-storage.service';

export interface IEvidenceFile {
  bytes: Buffer;
  fileName: string;
  contentType: string;
}

/**
 * The evidence files of "Được kiêm nhiệm" (QT-36c f): anyone with View of FIN-01 opens or
 * downloads them. Opening one changes nothing, so it writes no audit line (QT-34 b logs changes;
 * only QT-21a f and QT-44.2 g log an opening, and neither covers these files).
 */
@Injectable()
export class CompanyEvidenceFilesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: FileStorageService,
  ) {}

  async open(companyId: string, evidenceId: string): Promise<IEvidenceFile> {
    const evidence = await this.prisma.companyDualRoleEvidence.findFirst({
      where: { id: evidenceId, companyId },
      select: { fileKey: true, fileName: true },
    });
    if (!evidence) {
      throw new NotFoundException('Evidence file not found');
    }
    const bytes = await this.storage.read(evidence.fileKey);
    return {
      bytes,
      fileName: evidence.fileName,
      // Only PDFs and photos are taken (QT-36c b); anything else is served as plain bytes.
      contentType: detectDocumentType(bytes) ?? 'application/octet-stream',
    };
  }
}
