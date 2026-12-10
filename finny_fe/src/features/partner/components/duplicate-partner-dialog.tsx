import { useEffect, useState } from 'react';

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
  /** The partner `errorText` is about: the reason shows only while that partner is picked. */
  errorPartnerId?: string;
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
  errorPartnerId,
  onUseExisting,
  onCreateNew,
  onDismiss,
}: IDuplicatePartnerDialogProps) => {
  const { t } = useTranslation('partner');
  const [selectedId, setSelectedId] = useState<string>();
  const selected = matches.find(({ id }) => id === selectedId) ?? matches[0];

  // The request cannot be called back, so the dialog waits for it. Escape is held back before the
  // browser makes it a request to close: Chromium lets a page refuse only a couple of those in a
  // row (close watchers), then closes the dialog anyway, behind React's back.
  useEffect(() => {
    if (!isBusy) return undefined;
    const holdEscape = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') event.preventDefault();
    };
    document.addEventListener('keydown', holdEscape, true);
    return () => document.removeEventListener('keydown', holdEscape, true);
  }, [isBusy]);

  if (!selected) return null;

  const isSingle = matches.length === 1;
  const descriptionKey =
    DESCRIPTION_KEYS[isSingle ? 'single' : 'many'][
      isNewPartnerName(selected, typedName) ? 'newName' : 'knownName'
    ];
  const handleUseExisting = (): void => {
    onUseExisting(selected);
  };
  // Any other request to close waits for the request too, like the buttons do.
  const handleOpenChange = (): void => {
    if (!isBusy) onDismiss();
  };
  // A reason is about the partner the request was for, not about another one picked since.
  const shownErrorText = errorPartnerId === selected.id ? errorText : undefined;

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
        disabled={isBusy}
        matches={matches}
        onSelect={setSelectedId}
        selectedId={selected.id}
      />
      <p className={cn(styles.basis, 'mindra-text-xs-regular')}>{t('duplicate.basis')}</p>
      {shownErrorText ? (
        <Callout className={styles.error} title={t('duplicate.useFailed')} tone="destructive">
          {shownErrorText}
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
