import { EDefaultAccountScope } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { getRowScope } from './default-account-view';
import { defaultAccountFormSchema } from './schemas';

import type { IDefaultAccount, IDefaultAccountInput } from '@finny/shared';

import type { IDefaultAccountFormValues } from './schemas';

/** Bảng 4.12 of a row to edit, or of a new one: shared by the group by default. */
const toFormValues = (row: IDefaultAccount | null): IDefaultAccountFormValues => ({
  scope: row ? getRowScope(row) : EDefaultAccountScope.Shared,
  voucherTypeId: row?.voucherType?.id ?? '',
  transactionKind: row?.transactionKind ?? '',
  lineRole: row?.lineRole ?? '',
  side: row?.side ?? '',
  accountId: row?.account.id ?? '',
});

/** The form of Bảng 4.12, checked (3b) before anything is sent. */
export const useDefaultAccountForm = (row: IDefaultAccount | null) =>
  useForm<IDefaultAccountFormValues, unknown, IDefaultAccountInput>({
    resolver: zodResolver(defaultAccountFormSchema),
    defaultValues: toFormValues(row),
  });

export type TDefaultAccountForm = ReturnType<typeof useDefaultAccountForm>;
