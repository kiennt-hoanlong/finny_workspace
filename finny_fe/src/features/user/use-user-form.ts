import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { EMPTY_USER_FORM, toUserFormValues } from './format';
import { composeEditUserFormSchema, userFormSchema } from './schemas';

import type { IUserDetail } from '@finny/shared';

import type { TUserFormInput, TUserFormValues } from './schemas';

/** The user form of FIN-01 Bảng 4.4: empty for a new account, or filled with the one to edit. */
export const useUserForm = (user?: IUserDetail) =>
  useForm<TUserFormValues, unknown, TUserFormInput>({
    resolver: zodResolver(user ? composeEditUserFormSchema(user) : userFormSchema),
    defaultValues: user ? toUserFormValues(user) : EMPTY_USER_FORM,
  });

export type TUserFormApi = ReturnType<typeof useUserForm>;
