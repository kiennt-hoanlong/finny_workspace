import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import {
  Button,
  cn,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import styles from './duplicate-partner-dialog.module.css';
import { DuplicatePartnerOptions } from './duplicate-partner-options';

import type { IPartner } from '@finny/shared';

interface IDuplicatePartnerDialogProps {
  /** Partners that already carry the tax code typed on the form: at least one. */
  matches: IPartner[];
  /** "Dùng đối tác này": nothing is created, the user goes on with the partner picked. */
  onUseExisting: (partner: IPartner) => void;
  /** "Không phải, tạo mới". */
  onCreateNew: () => void;
  /** Escape: back to the form, nothing created. */
  onDismiss: () => void;
}

/**
 * Dialog "Có phải là …?" of design 4.2 (Figma 383:23708), shown before a partner is created with
 * a tax code another partner already has. The design draws one match; with several the user
 * picks one, the first by default.
 */
export const DuplicatePartnerDialog = ({
  matches,
  onUseExisting,
  onCreateNew,
  onDismiss,
}: IDuplicatePartnerDialogProps) => {
  const { t } = useTranslation('partner');
  const [selectedId, setSelectedId] = useState<string>();
  const selected = matches.find(({ id }) => id === selectedId) ?? matches[0];

  if (!selected) return null;

  const isSingle = matches.length === 1;
  const handleUseExisting = (): void => {
    onUseExisting(selected);
  };

  return (
    <Dialog open className={styles.dialog} onOpenChange={onDismiss}>
      <DialogHeader className={styles.header}>
        <DialogTitle>
          {isSingle
            ? t('duplicate.title', { code: selected.code, name: selected.name })
            : t('duplicate.titleMany', { total: matches.length })}
        </DialogTitle>
        <DialogDescription>
          {isSingle ? t('duplicate.description') : t('duplicate.descriptionMany')}
        </DialogDescription>
      </DialogHeader>
      <DuplicatePartnerOptions
        matches={matches}
        onSelect={setSelectedId}
        selectedId={selected.id}
      />
      <p className={cn(styles.basis, 'mindra-text-xs-regular')}>{t('duplicate.basis')}</p>
      <DialogFooter className={styles.footer}>
        <Button onClick={onCreateNew} variant="outline">
          {t('duplicate.createNew')}
        </Button>
        <Button onClick={handleUseExisting}>{t('duplicate.useExisting')}</Button>
      </DialogFooter>
    </Dialog>
  );
};
