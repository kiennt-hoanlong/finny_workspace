import { EEntryImportMarkCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { formatIsoAsVnDate, formatVnNumber } from '@mindra-ui';

import { formatMonth } from './format';

import type {
  IJournalIssue,
  TEntryImportMark,
  TEntryImportParams,
  TJournalIssueParam,
} from '@finny/shared';
import type { TFunction } from 'i18next';

const DAY_PARAMS: readonly string[] = ['date', 'dueDate', 'documentDate'];
/** Days that stand for their month: the first and the last one to catch up on. */
const MONTH_PARAMS: readonly string[] = ['from', 'to'];

const formatFindingParam = (name: string, param: TJournalIssueParam): string => {
  if (param === null) return '';
  if (typeof param === 'number') return formatVnNumber(param, 0);
  if (Array.isArray(param)) return param.join(', ');
  if (DAY_PARAMS.includes(name)) return formatIsoAsVnDate(param);
  if (MONTH_PARAMS.includes(name)) return formatMonth(param);
  return name === 'period' ? formatMonth(`${param}-01`) : param;
};

/** What a sentence on a row of a file of entries quotes, as the screens write days and figures. */
export const formatFindingParams = (params: TEntryImportParams): Record<string, string> =>
  Object.fromEntries(
    Object.entries(params).map(([name, param]) => [name, formatFindingParam(name, param)]),
  );

/** `fileName`: of the file `rowNo` is a row of, where the screen does not say which one it is. */
type TMarkToTell = TEntryImportMark & { fileName?: string | null };

/** What a mark says, to go after the row or the line it is about. */
const describeMark = (
  t: TFunction<'entryImport'>,
  { code, params }: Pick<TEntryImportMark, 'code' | 'params'>,
  company: string,
): string => {
  const quoted = formatFindingParams(params);
  // The box an account asks for has a column of each side: `side` picks the one to name. `ns`: the
  // sentences of the journal quote a mark too.
  return t(`mark.${code}`, { ...quoted, company, context: quoted.side, ns: 'entryImport' });
};

/**
 * The sentence of a mark ("Đánh dấu dòng thiếu", UC 4.17 2m to 2r), said on the check of the file
 * and on the draft made of it: "Dòng 2 của tệp: thiếu số chứng từ…".
 */
export const formatEntryImportMark = (
  t: TFunction<'entryImport'>,
  { rowNo, code, params, fileName = null }: TMarkToTell,
  company: string,
): string => {
  const sentence = describeMark(t, { code, params }, company);
  return fileName === null
    ? t('row.sentence', { rowNo, sentence })
    : t('row.sentenceOfFile', { rowNo, fileName, sentence });
};

const isMarkCode = (code: TJournalIssueParam | undefined): code is EEntryImportMarkCode =>
  Object.values<TJournalIssueParam | undefined>(EEntryImportMarkCode).includes(code);

/**
 * The same said of a draft that is not posted for it (UC 4.17, 5a), for the screen to put after the
 * line: "mã đối tượng DT00999 không dùng được ở Mindra…". `null` for a mark not known here.
 */
export const describeMarkIssue = (
  t: TFunction<'entryImport'>,
  { params = {} }: Pick<IJournalIssue, 'params'>,
  company: string,
): string | null => {
  const { mark, ...quoted } = params;
  return isMarkCode(mark) ? describeMark(t, { code: mark, params: quoted }, company) : null;
};

/** `formatEntryImportMark` with the words of the page and the name of the working company. */
export const useEntryImportMarkText = () => {
  const { t } = useTranslation('entryImport');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  return (mark: TMarkToTell): string => formatEntryImportMark(t, mark, company);
};
