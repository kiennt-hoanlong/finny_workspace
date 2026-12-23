import { useTranslation } from 'react-i18next';

import { formatIsoAsVnDate } from '@mindra-ui';

import { ReadOnlyField } from './read-only-field';

import type { IProject } from '@finny/shared';

/** A closed project changes its name only: the rest is shown (hạng mục con bước 4). */
export const ProjectClosedFields = ({ project }: { project: IProject }) => {
  const { t } = useTranslation('project');
  const { customer, manager, startDate, endDate } = project;
  const managerName = manager?.isResigned
    ? t('format.resigned', { name: manager.fullName })
    : manager?.fullName;

  return (
    <>
      <ReadOnlyField
        id="project-customer"
        label={t('field.customer')}
        value={customer?.name ?? t('label.internal')}
      />
      <ReadOnlyField
        id="project-manager"
        label={t('field.manager')}
        value={managerName ?? t('field.none')}
      />
      <ReadOnlyField
        id="project-start"
        label={t('field.startDate')}
        value={startDate ? formatIsoAsVnDate(startDate) : ''}
      />
      <ReadOnlyField
        id="project-end"
        label={t('field.endDate')}
        value={endDate ? formatIsoAsVnDate(endDate) : ''}
      />
    </>
  );
};
