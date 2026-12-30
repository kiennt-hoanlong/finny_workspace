/** The columns every import file must have, as the template heads them (UC 4.6 step 1). */
export const PARTNER_IMPORT_FILE_HEADERS = [
  'Mã đối tác',
  'Tên đối tác',
  'Loại đối tác',
  'Là khách hàng',
  'Là nhà cung cấp',
  'Mã số thuế',
];

/**
 * The header row of an import file: the columns a test fills in, then the others every file must
 * have, with nothing under them.
 */
export const partnerImportHeader = (...columns: string[]): string[] => {
  const given = new Set(columns.map((column) => column.replace(' *', '')));
  return [...columns, ...PARTNER_IMPORT_FILE_HEADERS.filter((column) => !given.has(column))];
};
