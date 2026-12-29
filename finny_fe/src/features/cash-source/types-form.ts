import type { IBank, ICashSource, ICashSourceOptions, ICurrency } from '@finny/shared';
import type { UseFormReturn } from 'react-hook-form';

import type { IKeptRead } from '@/lib';

import type { ICashSourceFormRules } from './cash-source-view';
import type { ICashSourceFormValues } from './schemas';

/** What each group of fields of the form reads. */
export interface ICashSourceFieldsProps {
  form: UseFormReturn<ICashSourceFormValues>;
  rules: ICashSourceFormRules;
  /** The sentence under a field: its own check, or the refusal of the backend. */
  errorOf: (name: keyof ICashSourceFormValues) => string | undefined;
  /** "Sửa": the source as saved, whose locked fields are shown by name. */
  source: ICashSource | null;
  /** "Thêm": the accounts and custodians to choose from. */
  options: ICashSourceOptions | null;
  /** The lists its fields choose from; the form says once when one could not be read. */
  lists: { banks: IKeptRead<IBank[]>; currencies: IKeptRead<ICurrency[]> };
}
