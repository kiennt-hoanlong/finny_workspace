import { hasDocumentExtension } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { getErrorTextKey, saveBlob, showBlob } from '@/lib';
import { useToast } from '@mindra-ui';

import { usePartnerAttachmentFileMutation } from './use-partner-attachments';

import type { IPartnerAttachment } from '@finny/shared';

/** The server tells the kind by the content: a file whose name says otherwise is only saved. */
const isShownByBrowser = ({ type }: Blob): boolean =>
  type === 'application/pdf' || type.startsWith('image/');

/**
 * The file of one row (FIN-21 UC-06 steps 2 and 3): a press of its name shows a PDF or a photo in a
 * new tab and saves any other kind; "Tải về" saves it whatever it is, under its own name.
 */
export const usePartnerFileOpening = (
  partnerId: string,
  { id, fileName }: Pick<IPartnerAttachment, 'id' | 'fileName'>,
) => {
  const { t } = useTranslation('common');
  const { showToast } = useToast();
  const { mutateAsync, isPending } = usePartnerAttachmentFileMutation();

  /** Waited for here, not by the row: the tab gets its file though the row, or the page, went. */
  const read = (deliver: (file: Blob) => void, tab: Window | null): void => {
    void mutateAsync({ partnerId, attachmentId: id }).then(deliver, (error: unknown) => {
      tab?.close();
      showToast(t(getErrorTextKey(error)), 'destructive');
    });
  };
  const save = (): void => read((file) => saveBlob(file, fileName), null);

  return {
    isReading: isPending,
    save,
    open: (): void => {
      if (!hasDocumentExtension(fileName)) {
        save();
        return;
      }
      // The tab opens with the click: one opened once the file is here would be blocked.
      const tab = window.open('', '_blank');
      read((file) => {
        if (isShownByBrowser(file)) {
          showBlob(file, fileName, tab);
          return;
        }
        tab?.close();
        saveBlob(file, fileName);
      }, tab);
    },
  };
};
