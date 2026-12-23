import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import {
  EMPTY_PROJECT_FORM,
  EMPTY_SUB_ITEM_FORM,
  projectFormSchema,
  subItemFormSchema,
} from './schemas';

import type {
  IProject,
  IProjectSubItem,
  ISaveProjectInput,
  ISaveProjectSubItemInput,
} from '@finny/shared';

import type { IProjectFormValues, ISubItemFormValues } from './schemas';

/** The values of a project the form edits; a new one starts empty. */
export const toProjectFormValues = (project: IProject | null): IProjectFormValues =>
  project
    ? {
        code: project.code,
        name: project.name,
        customerPartnerId: project.customer?.id ?? '',
        managerUserId: project.manager?.id ?? '',
        startDate: project.startDate,
        endDate: project.endDate,
      }
    : EMPTY_PROJECT_FORM;

/** "Thêm dự án" and "Sửa", checked by Bảng 4.15 before anything is sent. */
export const useProjectForm = (project: IProject | null) =>
  useForm<IProjectFormValues, unknown, ISaveProjectInput>({
    resolver: zodResolver(projectFormSchema),
    defaultValues: toProjectFormValues(project),
  });

/** "Thêm hạng mục con" and "Sửa", checked by Bảng 4.15b before anything is sent. */
export const useSubItemForm = (subItem: IProjectSubItem | null) =>
  useForm<ISubItemFormValues, unknown, ISaveProjectSubItemInput>({
    resolver: zodResolver(subItemFormSchema),
    defaultValues: subItem
      ? { code: subItem.code, name: subItem.name, costTypeId: subItem.costType.id }
      : EMPTY_SUB_ITEM_FORM,
  });
