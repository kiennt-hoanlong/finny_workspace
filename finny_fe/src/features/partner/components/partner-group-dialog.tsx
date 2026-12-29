import { useRef, useState } from 'react';

import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion, ReadFailure } from '@/features/approval';
import { useReadFailureText } from '@/features/list-filter';
import { useFocusAfterSend, useHoldEscape, useIsMounted } from '@/lib';
import {
  Button,
  cn,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  PlusIcon,
  Skeleton,
  ToastOutlet,
} from '@mindra-ui';

import { usePartnerGroupRow } from '../use-partner-group-row';
import { usePartnerGroupsQuery } from '../use-partner-groups';
import { usePartnerListParams } from '../use-partner-list';
import { DeletePartnerGroupDialog } from './delete-partner-group-dialog';
import styles from './partner-group-dialog.module.css';
import { PartnerGroupForm } from './partner-group-form';
import { PartnerGroupTable } from './partner-group-table';

import type { IPartnerGroup } from '@finny/shared';

import type { TPartnerGroupRow } from '../use-partner-group-row';

interface IPartnerGroupListProps {
  groupRow: TPartnerGroupRow;
  onDelete: (group: IPartnerGroup, opener: HTMLElement) => void;
}

/** The group "Xóa" was pressed on, and that button. */
interface IDeletion {
  group: IPartnerGroup;
  opener: HTMLElement;
}

/**
 * The groups, or why they could not be read. When reading them again fails, the groups already on
 * screen stay under the notice.
 */
const PartnerGroupList = ({ groupRow, onDelete }: IPartnerGroupListProps) => {
  const { t } = useTranslation('partner');
  const getFailureText = useReadFailureText();
  const groups = usePartnerGroupsQuery();

  const handleRetry = (): void => {
    void groups.refetch();
  };

  if (groups.isPending) return <Skeleton aria-busy="true" className={styles.skeleton} />;
  const notice = groups.isError ? (
    <ReadFailure describeError={getFailureText} error={groups.error} onRetry={handleRetry} />
  ) : null;
  if (groups.isLoadingError) return notice;
  return (
    <>
      {notice}
      {groups.data.length === 0 ? (
        <p className={cn(styles.empty, 'mindra-text-sm-regular')}>{t('group.empty')}</p>
      ) : (
        <PartnerGroupTable
          editingId={groupRow.row?.group?.id}
          groups={groups.data}
          isBusy={groupRow.isSaving}
          onDelete={onDelete}
          onEdit={(group, opener) => groupRow.open({ group, opener })}
        />
      )}
    </>
  );
};

/**
 * Dialog "Nhóm đối tác" of the partner list (UC 4.1 step 8, QT-35; Figma 738:10656), for a user who
 * may update the partners: the groups of one level, added and renamed in a row above them. Escape
 * leaves that row while it is open, as "Hủy" does, and the dialog otherwise, as "Đóng" does.
 */
export const PartnerGroupDialog = ({ onClose }: { onClose: () => void }) => {
  const { t } = useTranslation('partner');
  const addButton = useRef<HTMLButtonElement>(null);
  const groupRow = usePartnerGroupRow(addButton);
  const { row, isSaving, leave } = groupRow;
  const [deletion, setDeletion] = useState<IDeletion | null>(null);
  const [{ group: filteredGroupId }, setListParams] = usePartnerListParams();
  const isMounted = useIsMounted();
  useHoldEscape(isSaving);
  useFocusAfterSend(isSaving);

  const handleOpenChange = (): void => {
    if (isSaving) return;
    if (row) groupRow.cancel();
    else onClose();
  };
  // The question holds the focus until it is closed.
  const closeQuestion = (): void => flushSync(() => setDeletion(null));
  const handleKept = ({ opener }: IDeletion): void => {
    closeQuestion();
    // A refusal may have put a dimmed "Xóa" in the place of the one pressed.
    (opener.isConnected ? opener : addButton.current)?.focus();
  };
  const handleDeleted = ({ group }: IDeletion): void => {
    closeQuestion();
    groupRow.settleDeleted(group);
    // The list must not go on filtering by a group that is gone. Once the page was left, the address
    // is the one of another page.
    if (group.id === filteredGroupId && isMounted())
      void setListParams({ group: null, page: null });
  };

  return (
    <>
      <Dialog open className={styles.dialog} onOpenChange={handleOpenChange}>
        <ToastOutlet />
        <DialogHeader className={styles.header}>
          <DialogTitle>{t('group.title')}</DialogTitle>
          <DialogDescription>{t('group.description')}</DialogDescription>
        </DialogHeader>
        <div className={styles.body}>
          <Button
            ref={addButton}
            className={styles.add}
            disabled={isSaving || row?.group === null}
            onClick={(event) => groupRow.open({ group: null, opener: event.currentTarget })}
            variant="outline"
          >
            <PlusIcon />
            {t('group.add')}
          </Button>
          {row ? <PartnerGroupForm key={row.group?.id ?? ''} groupRow={groupRow} /> : null}
          <PartnerGroupList
            groupRow={groupRow}
            onDelete={(group, opener) => setDeletion({ group, opener })}
          />
        </div>
        <DialogFooter className={styles.footer}>
          <Button disabled={isSaving} onClick={() => leave(onClose)} variant="outline">
            {t('group.close')}
          </Button>
        </DialogFooter>
      </Dialog>
      <LeaveFormQuestion {...groupRow.question} />
      {deletion ? (
        <DeletePartnerGroupDialog
          group={deletion.group}
          onClose={() => handleKept(deletion)}
          onDeleted={() => handleDeleted(deletion)}
        />
      ) : null}
    </>
  );
};
