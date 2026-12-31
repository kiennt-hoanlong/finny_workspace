import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { EMPTY_DEPARTMENT_FORM, toDepartmentFormValues } from './format';
import { departmentFormSchema, newDepartmentFormSchema } from './schemas';

import type { IDepartment } from '@finny/shared';

import type { TDepartmentFormInput, TDepartmentFormValues } from './schemas';

/** The department form of FIN-01 Bảng 4.7: empty for a new department, or filled with one. */
export const useDepartmentForm = (department?: IDepartment) =>
  useForm<TDepartmentFormValues, unknown, TDepartmentFormInput>({
    resolver: zodResolver(department ? departmentFormSchema : newDepartmentFormSchema),
    defaultValues: department ? toDepartmentFormValues(department) : EMPTY_DEPARTMENT_FORM,
  });

export type TDepartmentFormApi = ReturnType<typeof useDepartmentForm>;
