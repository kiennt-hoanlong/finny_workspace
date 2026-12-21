import { HttpStatus, StreamableFile } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';

export const XLSX_CONTENT_TYPE =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export interface IExcelFile {
  fileName: string;
  bytes: Buffer;
}

/** Documents a route that answers an Excel file itself, outside the envelope. */
export const ApiExcelFile = (): MethodDecorator =>
  ApiResponse({
    status: HttpStatus.OK,
    description: 'The Excel file, named in `Content-Disposition`',
    content: { [XLSX_CONTENT_TYPE]: { schema: { type: 'string', format: 'binary' } } },
  });

export const toExcelResponse = ({ fileName, bytes }: IExcelFile): StreamableFile =>
  new StreamableFile(bytes, {
    type: XLSX_CONTENT_TYPE,
    disposition: `attachment; filename="export.xlsx"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
  });
