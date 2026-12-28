import { useTranslation } from 'react-i18next';

import { ChoiceReadNotice } from '@/features/approval';
import { useKeptRead } from '@/lib';
import { Lookup } from '@mindra-ui';

import { useAccountListQuery } from '../hooks';
import { composeSharedAccountChoices } from '../shared-account-choices';
import { useAccountErrorText } from '../use-account-error-text';

import type { ComponentProps } from 'react';

type TSharedAccountLookupProps = Pick<
  ComponentProps<typeof Lookup>,
  'id' | 'name' | 'ref' | 'onBlur' | 'aria-invalid'
> & {
  /** The id of the account chosen; '' for none. */
  value: string;
  /** The account the row to edit holds: offered even once stopped. */
  keptId?: string | null;
  onChoose: (id: string) => void;
};

/**
 * Picks a shared account of any level by number or name, for a catalogue the group shares. Under
 * it, why there are no accounts to pick from.
 */
export const SharedAccountLookup = ({
  value,
  keptId = null,
  onChoose,
  ...props
}: TSharedAccountLookupProps) => {
  const { t } = useTranslation('account');
  const errorText = useAccountErrorText();
  const accounts = useKeptRead(useAccountListQuery({}), { isKeptWhenRefused: true });

  return (
    <>
      <Lookup
        {...props}
        codeLabel={t('column.code')}
        emptyText={t('lookup.empty')}
        formatSelected={({ code, name }) => `${code} ${name}`}
        nameLabel={t('column.name')}
        onValueChange={(id) => onChoose(id ?? '')}
        placeholder={t('lookup.placeholder')}
        value={value === '' ? null : value}
        options={composeSharedAccountChoices(accounts.data ?? [], keptId).map(
          ({ id, code, name }) => ({
            value: id,
            code,
            name,
          }),
        )}
      />
      <ChoiceReadNotice describeError={errorText} reads={[accounts]} />
    </>
  );
};
