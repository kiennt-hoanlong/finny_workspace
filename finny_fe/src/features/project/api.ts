import { apiClient, emptyResponseSchema, withExpectedVersion } from '@/lib';

import {
  projectDetailSchema,
  projectFormOptionsSchema,
  projectListSchema,
  projectSchema,
  subItemSchema,
} from './schemas';

import type {
  IProject,
  IProjectDetail,
  IProjectFormOptions,
  IProjectSubItem,
  ISaveProjectInput,
} from '@finny/shared';

import type {
  ICreateSubItemVariables,
  IDeleteProjectVariables,
  IDeleteSubItemVariables,
  IProjectStatusVariables,
  ISubItemStatusVariables,
  ISubItemTarget,
  IUpdateProjectVariables,
  IUpdateSubItemVariables,
} from './types';

const PROJECTS = '/projects';

const projectPath = (id: string): string => `${PROJECTS}/${encodeURIComponent(id)}`;

const subItemsPath = (projectId: string): string => `${projectPath(projectId)}/sub-items`;

const subItemPath = ({ projectId, subItemId }: ISubItemTarget): string =>
  `${subItemsPath(projectId)}/${encodeURIComponent(subItemId)}`;

/** Every project of the working company: the list filters, sorts and pages them here. */
export const getProjects = async (signal?: AbortSignal): Promise<IProject[]> =>
  apiClient(PROJECTS, projectListSchema, { signal });

export const getProjectFormOptions = async (signal?: AbortSignal): Promise<IProjectFormOptions> =>
  apiClient(`${PROJECTS}/form-options`, projectFormOptionsSchema, { signal });

export const getProject = async (id: string, signal?: AbortSignal): Promise<IProjectDetail> =>
  apiClient(projectPath(id), projectDetailSchema, { signal });

export const createProject = async (input: ISaveProjectInput): Promise<IProject> =>
  apiClient(PROJECTS, projectSchema, { method: 'POST', body: JSON.stringify(input) });

export const updateProject = async ({ id, input }: IUpdateProjectVariables): Promise<IProject> =>
  apiClient(projectPath(id), projectSchema, { method: 'PATCH', body: JSON.stringify(input) });

export const changeProjectStatus = async ({
  id,
  action,
  expectedUpdatedAt,
}: IProjectStatusVariables): Promise<IProject> =>
  apiClient(`${projectPath(id)}/${action}`, projectSchema, {
    method: 'POST',
    body: JSON.stringify({ expectedUpdatedAt }),
  });

export const deleteProject = async ({
  id,
  expectedUpdatedAt,
}: IDeleteProjectVariables): Promise<void> =>
  apiClient(withExpectedVersion(projectPath(id), expectedUpdatedAt), emptyResponseSchema, {
    method: 'DELETE',
  });

export const createSubItem = async ({
  projectId,
  input,
}: ICreateSubItemVariables): Promise<IProjectSubItem> =>
  apiClient(subItemsPath(projectId), subItemSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });

export const updateSubItem = async ({
  input,
  ...target
}: IUpdateSubItemVariables): Promise<IProjectSubItem> =>
  apiClient(subItemPath(target), subItemSchema, { method: 'PATCH', body: JSON.stringify(input) });

export const changeSubItemStatus = async ({
  action,
  expectedUpdatedAt,
  ...target
}: ISubItemStatusVariables): Promise<IProjectSubItem> =>
  apiClient(`${subItemPath(target)}/${action}`, subItemSchema, {
    method: 'POST',
    body: JSON.stringify({ expectedUpdatedAt }),
  });

export const deleteSubItem = async ({
  expectedUpdatedAt,
  ...target
}: IDeleteSubItemVariables): Promise<void> =>
  apiClient(withExpectedVersion(subItemPath(target), expectedUpdatedAt), emptyResponseSchema, {
    method: 'DELETE',
  });
