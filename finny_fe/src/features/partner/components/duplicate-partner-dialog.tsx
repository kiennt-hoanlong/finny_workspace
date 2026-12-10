import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import {
  Button,
  Callout,
  cn,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import { isNewPartnerName } from '../format';
import styles from './duplicate-partner-dialog.module.css';
import { DuplicatePartnerOptions } from './duplicate-partner-options';

import type { IPartner } from '@finny/shared';

interface IDuplicatePartnerDialogProps {
  /** Partners that already carry the tax code typed on the form: at least one. */
  matches: IPartner[];
  /** The name typed on the form, which becomes another name of the partner picked. */
  typedName: string;
  /** "Dùng đối tác này" is being saved: the dialog waits for it. */
  isBusy: boolean;
  /** Translated reason "Dùng đối tác này" did not go through. */
  errorText?: string;
  /** "Dùng đối tác này": nothing is created, the user goes on with the partner picked. */
  onUseExisting: (partner: IPartner) => void;
  /** "Không phải, tạo mới". */
  onCreateNew: () => void;
  /** Escape: back to the form, nothing created. */
  onDismiss: () => void;
}

/**
 * The description, by the number of partners offered and by whether the name typed on the form
 * is new to the partner picked: a name it already goes by is not saved again.
 */
const DESCRIPTION_KEYS = {
  single: { newName: 'duplicate.description', knownName: 'duplicate.descriptionKnownName' },
  many: { newName: 'duplicate.descriptionMany', knownName: 'duplicate.descriptionManyKnownName' },
} as const;

/**
 * Dialog "Có phải là …?" of design 4.2 (Figma 383:23708), shown before a partner is created with
 * a tax code another partner already has. The design draws one match; with several the user
 * picks one, the first by default.
 */
export const DuplicatePartnerDialog = ({
  matches,
  typedName,
  isBusy,
  errorText,
  onUseExisting,
  onCreateNew,
  onDismiss,
}: IDuplicatePartnerDialogProps) => {
  const { t } = useTranslation('partner');
  const [selectedId, setSelectedId] = useState<string>();
  const selected = matches.find(({ id }) => id === selectedId) ?? matches[0];

  if (!selected) return null;

  const isSingle = matches.length === 1;
  const descriptionKey =
    DESCRIPTION_KEYS[isSingle ? 'single' : 'many'][
      isNewPartnerName(selected, typedName) ? 'newName' : 'knownName'
    ];
  const handleUseExisting = (): void => {
    onUseExisting(selected);
  };
  // The request cannot be called back: Escape waits for it like the buttons do.
  const handleOpenChange = (): void => {
    if (!isBusy) onDismiss();
  };

  return (
    <Dialog open className={styles.dialog} onOpenChange={handleOpenChange}>
      <DialogHeader className={styles.header}>
        <DialogTitle>
          {isSingle
            ? t('duplicate.title', { code: selected.code, name: selected.name })
            : t('duplicate.titleMany', { total: matches.length })}
        </DialogTitle>
        <DialogDescription>{t(descriptionKey, { name: typedName })}</DialogDescription>
      </DialogHeader>
      <DuplicatePartnerOptions
        matches={matches}
        onSelect={setSelectedId}
        selectedId={selected.id}
      />
      <p className={cn(styles.basis, 'mindra-text-xs-regular')}>{t('duplicate.basis')}</p>
      {errorText ? (
        <Callout className={styles.error} title={t('duplicate.useFailed')} tone="destructive">
          {errorText}
        </Callout>
      ) : null}
      <DialogFooter className={styles.footer}>
        <Button disabled={isBusy} onClick={onCreateNew} variant="outline">
          {t('duplicate.createNew')}
        </Button>
        <Button disabled={isBusy} onClick={handleUseExisting}>
          {isBusy ? t('form.saving') : t('duplicate.useExisting')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
