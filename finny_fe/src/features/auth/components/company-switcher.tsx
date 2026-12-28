import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { hasUnsavedChanges, isSessionElsewhere } from '@/lib';
import { AppHeaderEntity, Badge, BuildingIcon, MenuGroup, MenuItem } from '@mindra-ui';

import { formatCompanyLabel, formatCompanyShortLabel } from '../format';
import { useSessionQuery } from '../hooks';
import { useSwitchCompanyMutation, useWorkingCompaniesQuery } from '../use-working-company';
import styles from './company-switcher.module.css';
import { UnsavedChangesDialog } from './unsaved-changes-dialog';

import type { IWorkingCompany } from '@finny/shared';

/**
 * The working company in the header (the `entity` slot of `AppHeader`) (FIN-01 UC 4.3). A user with a role at several companies
 * picks another one here; with a single company the name is plain text (1a).
 */
export const CompanySwitcher = () => {
  const { t } = useTranslation('common');
  const { data: user } = useSessionQuery();
  const activeCompany = user?.activeCompany ?? null;
  const { data: companies = [] } = useWorkingCompaniesQuery(activeCompany !== null);
  const { mutate, isPending } = useSwitchCompanyMutation();
  const [askedCompany, setAskedCompany] = useState<IWorkingCompany | null>(null);

  if (!activeCompany) return null;

  const handleSelectCompany = (company: IWorkingCompany): void => {
    if (company.id === activeCompany.id) {
      // The session went elsewhere: it comes back, and the form stays, so there is nothing to ask.
      if (isSessionElsewhere()) mutate(company.id);
      return;
    }
    if (hasUnsavedChanges()) setAskedCompany(company);
    else mutate(company.id);
  };

  const handleConfirmSwitch = (): void => {
    if (askedCompany) mutate(askedCompany.id);
    setAskedCompany(null);
  };

  const activeLabel = formatCompanyShortLabel(activeCompany);

  return (
    <div className={styles.switcher}>
      {companies.length > 1 ? (
        <AppHeaderEntity label={t('company.switch')} name={activeLabel}>
          <MenuGroup label={t('company.menuLabel')}>
            {companies.map((company) => (
              <MenuItem
                key={company.id}
                checked={company.id === activeCompany.id}
                disabled={isPending}
                icon={<BuildingIcon />}
                onSelect={() => handleSelectCompany(company)}
                type="radio"
              >
                <span className={styles.option}>
                  {formatCompanyShortLabel(company)}
                  {company.isActive ? null : (
                    <Badge variant="secondary">{t('company.inactive')}</Badge>
                  )}
                </span>
              </MenuItem>
            ))}
          </MenuGroup>
        </AppHeaderEntity>
      ) : (
        <span className={styles.name}>{activeLabel}</span>
      )}
      {activeCompany.isActive ? null : <Badge variant="warning">{t('company.inactive')}</Badge>}
      <UnsavedChangesDialog
        confirmLabel={t('company.unsaved.confirm')}
        isOpen={askedCompany !== null}
        onConfirm={handleConfirmSwitch}
        onStay={() => setAskedCompany(null)}
        title={t('company.unsaved.title')}
        description={
          askedCompany
            ? t('company.unsaved.description', { company: formatCompanyLabel(askedCompany) })
            : undefined
        }
      />
    </div>
  );
};
