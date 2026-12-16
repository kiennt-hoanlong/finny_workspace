/** FIN-13 UC 4.7 step 11, FIN-02 QT-89: the export of the general journal to MISA. */

/** The sheet of the file an entry is on. */
export const EMisaExportSheet = {
  /** Rows to import into MISA. */
  Main: 'MAIN',
  /** To type into MISA by hand. */
  Manual: 'MANUAL',
  /** Only compared with the export before. */
  CompareOnly: 'COMPARE_ONLY',
} as const;

export type EMisaExportSheet = (typeof EMisaExportSheet)[keyof typeof EMisaExportSheet];
