import { useState } from 'react';

import { EPartnerDuplicateSignal } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useHoldEscape } from '@/lib';
import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import styles from './duplicate-partner-dialog.module.css';
import { DuplicatePartnerOptions } from './duplicate-partner-options';

import type { IPartnerDuplicateSuggestion } from '@finny/shared';

import type { IDuplicatePartnerChoiceError } from '../use-duplicate-partner-choice';

interface IDuplicatePartnerDialogProps {
  /** The partners the form may duplicate, strongest first (QT-21 e): at least one. */
  suggestions: IPartnerDuplicateSuggestion[];
  /** The name typed on the form, which becomes another name of the partner used. */
  typedName: string;
  /** Said after the description, e.g. what becomes of the voucher the partner is added from. */
  note?: string;
  /** "Dùng đối tác này" is being saved: the dialog waits for it. */
  isBusy: boolean;
  /** Why "Dùng đối tác này" did not go through: shown only while that partner is picked. */
  error: IDuplicatePartnerChoiceError | null;
  /** "Dùng đối tác này": nothing is created, the user goes on with the partner picked. */
  onUseExisting: (suggestion: IPartnerDuplicateSuggestion) => void;
  /** "Không phải, thêm đối tác mới". */
  onCreateNew: () => void;
  /** "Sửa lại" or Escape: back to the form, nothing created. */
  onDismiss: () => void;
}

/**
 * The description, by the number of partners offered and by whether the name typed on the form
 * is new to the partner picked. One it goes by, as its name or as another of its names, is not saved
 * again: the backend compares them alike for the signal and for the save ("tên chuẩn hóa").
 */
const DESCRIPTION_KEYS = {
  single: { newName: 'duplicate.description', knownName: 'duplicate.descriptionKnownName' },
  many: { newName: 'duplicate.descriptionMany', knownName: 'duplicate.descriptionManyKnownName' },
} as const;

/**
 * Dialog "Có phải là …?" of design 4.2 (Figma 191:1396, UC 4.2 5e), shown before a partner that
 * looks like one already in the directory is created (QT-21). One row per partner offered, the
 * first picked; the title names the partner picked.
 */
export const DuplicatePartnerDialog = ({
  suggestions,
  typedName,
  note,
  isBusy,
  error,
  onUseExisting,
  onCreateNew,
  onDismiss,
}: IDuplicatePartnerDialogProps) => {
  const { t } = useTranslation('partner');
  const [selectedId, setSelectedId] = useState<string>();
  // The request cannot be called back, so the dialog waits for it.
  useHoldEscape(isBusy);
  const selected = suggestions.find(({ partner }) => partner.id === selectedId) ?? suggestions[0];

  if (!selected) return null;

  const { partner, signals } = selected;
  const nameKey = signals.includes(EPartnerDuplicateSignal.SameName) ? 'knownName' : 'newName';
  const descriptionKey = DESCRIPTION_KEYS[suggestions.length === 1 ? 'single' : 'many'][nameKey];
  const description = t(descriptionKey, { name: typedName });
  const handleUseExisting = (): void => {
    onUseExisting(selected);
  };
  // Any other request to close waits for the request too, like the buttons do.
  const handleOpenChange = (): void => {
    if (!isBusy) onDismiss();
  };
  // A reason is about the partner the request was for, not about another one picked since.
  const errorText = error?.partnerId === partner.id ? error.text : undefined;

  return (
    <Dialog open className={styles.dialog} onOpenChange={handleOpenChange}>
      <DialogHeader className={styles.header}>
        <DialogTitle>
          {t('duplicate.title', { code: partner.code, name: partner.name })}
        </DialogTitle>
        <DialogDescription>{note ? `${description} ${note}` : description}</DialogDescription>
      </DialogHeader>
      <DuplicatePartnerOptions
        disabled={isBusy}
        label={t('duplicate.suggestions')}
        layout="dialog"
        onSelect={setSelectedId}
        selectedId={partner.id}
        suggestions={suggestions}
      />
      {errorText ? (
        <Callout className={styles.error} title={t('duplicate.useFailed')} tone="destructive">
          {errorText}
        </Callout>
      ) : null}
      <DialogFooter className={styles.footer}>
        <Button disabled={isBusy} onClick={onDismiss} variant="outline">
          {t('duplicate.back')}
        </Button>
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
