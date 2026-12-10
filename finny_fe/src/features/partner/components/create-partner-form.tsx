import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { getErrorTextKey, hasErrorCode } from '@/lib';

import { getPartnerPath, PARTNERS_PATH } from '../config';
import { useCreatePartnerFlow } from '../use-create-partner-flow';
import { usePartnerForm } from '../use-partner-form';
import { DuplicatePartnerDialog } from './duplicate-partner-dialog';
import { PartnerForm } from './partner-form';

import type { IPartner } from '@finny/shared';

/**
 * "Thêm đối tác" of design 4.2. Saving opens the new partner; a tax code another partner
 * already has first brings up the "Có phải là …?" dialog, and using that partner opens it.
 */
export const CreatePartnerForm = () => {
  const { t } = useTranslation(['partner', 'common']);
  const navigate = useNavigate();
  const form = usePartnerForm();

  const openPartner = (partner: IPartner): void => {
    void navigate(getPartnerPath(partner.id));
  };
  const flow = useCreatePartnerFlow({
    onCreated: openPartner,
    onUsedExisting: openPartner,
    onCodeTaken: () => {
      form.setError(
        'code',
        { type: 'server', message: 'partner:form.error.codeTaken' },
        { shouldFocus: true },
      );
    },
  });

  const getAliasErrorText = (): string | undefined => {
    if (!flow.aliasError) return undefined;
    if (hasErrorCode(flow.aliasError, EApiErrorCode.PartnerMerged)) return t('duplicate.merged');
    return t(getErrorTextKey(flow.aliasError), { ns: 'common' });
  };

  return (
    <>
      <PartnerForm
        cancelTo={PARTNERS_PATH}
        errorText={flow.error ? t(getErrorTextKey(flow.error), { ns: 'common' }) : undefined}
        form={form}
        isSaving={flow.isSaving}
        onSubmit={flow.save}
      />
      {flow.duplicates ? (
        <DuplicatePartnerDialog
          errorPartnerId={flow.aliasPartnerId}
          errorText={getAliasErrorText()}
          isBusy={flow.isAddingAlias}
          matches={flow.duplicates.matches}
          onCreateNew={flow.createAnyway}
          onDismiss={flow.dismissDuplicates}
          onUseExisting={flow.chooseExisting}
          typedName={flow.duplicates.input.name}
        />
      ) : null}
    </>
  );
};
