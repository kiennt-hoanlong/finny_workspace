import { AUDIT_EXPORT_MAX_ROWS } from '@finny/shared';
import { Injectable } from '@nestjs/common';

/**
 * The sizes the export works with. A provider, so the e2e suite checks the edges of each with a
 * handful of lines rather than a million.
 */
@Injectable()
export class AuditExportLimits {
  /** UC-04 E3. */
  maxRows = AUDIT_EXPORT_MAX_ROWS;

  /** The lines read from the log at a time while the file is written. */
  batchSize = 5_000;

  /** An export whose beat is older than this stopped with its process (E2). */
  staleAfterMs = 2 * 60 * 1000;
}
