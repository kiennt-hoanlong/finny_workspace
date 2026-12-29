import { WORKING_COMPANY_HEADER } from '@finny/shared';
import readXlsxFile, { Row } from 'read-excel-file/node';
import { ITestApp } from './app';
import { IClerk } from './journal-books';

export interface ILedgerFile {
  fileName: string;
  rows: Row[];
}

const EXCEL_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Calls an export of `/ledger` (route 5.5): a file cannot go through the JSON helper. */
export const exportLedgerFile = async (
  app: ITestApp,
  path: string,
  clerk: IClerk,
): Promise<ILedgerFile> => {
  const response = await fetch(`${app.baseUrl}/ledger/${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${clerk.token}`,
      [WORKING_COMPANY_HEADER]: clerk.companyId,
      'Content-Type': 'application/json',
    },
    body: '{}',
  });
  expect(response.status).toBe(200);
  expect(response.headers.get('content-type')).toBe(EXCEL_TYPE);
  const [, name = ''] =
    /filename\*=UTF-8''(.+)$/.exec(response.headers.get('content-disposition') ?? '') ?? [];
  const [sheet] = await readXlsxFile(Buffer.from(await response.arrayBuffer()));
  return { fileName: decodeURIComponent(name), rows: sheet?.data ?? [] };
};
