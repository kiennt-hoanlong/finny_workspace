import { EApiErrorCode } from '@finny/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { hasErrorCode } from '@/lib';

import {
  attachPartnerFile,
  getPartnerAttachmentFile,
  removePartnerAttachment,
  updatePartnerAttachment,
  uploadPartnerFile,
} from './api';
import { isPartnerRemoved } from './partner-error-text';
import {
  partnerAttachmentListOptions,
  partnerAttachmentRecordsOptions,
  partnerKeys,
} from './queries';

import type { IPartnerAttachmentRef } from './types';

/** "Tệp đính kèm" of the partner page (FIN-21 UC-06), in the order the files were attached. */
export const usePartnerAttachmentsQuery = (partnerId: string) =>
  useQuery(partnerAttachmentListOptions(partnerId));

/** "Đang gắn với N bản ghi" opened (FIN-21 UC-06 step 4). */
export const usePartnerAttachmentRecordsQuery = (attachment: IPartnerAttachmentRef) =>
  useQuery(partnerAttachmentRecordsOptions(attachment));

/**
 * What a write to the files of a partner reads again: the files and its history. After a refusal
 * the files are read again as well, without waiting for them: the refusal is told at once. A partner
 * merged meanwhile is read again too, so that its page shows it merged; one deleted meanwhile has
 * nothing left to read.
 */
const useReadFilesAgain = () => {
  const queryClient = useQueryClient();
  return {
    afterDone: async (partnerId: string): Promise<void> => {
      void queryClient.invalidateQueries({ queryKey: partnerKeys.histories(partnerId) });
      await queryClient.invalidateQueries({ queryKey: partnerKeys.attachments(partnerId) });
    },
    afterRefusal: (error: unknown, partnerId: string): void => {
      if (isPartnerRemoved(error)) return;
      const isMerged = hasErrorCode(error, EApiErrorCode.PartnerMerged);
      [
        partnerKeys.attachments(partnerId),
        ...(isMerged ? [partnerKeys.detail(partnerId), partnerKeys.lists()] : []),
      ].forEach((queryKey) => {
        void queryClient.invalidateQueries({ queryKey });
      });
    },
  };
};

/** One file of "Thêm tệp" on its way to the store. */
export const useUploadPartnerFileMutation = () => useMutation({ mutationFn: uploadPartnerFile });

/** That file put on the partner. Whoever sends several waits for each (`useAddPartnerFiles`). */
export const useAttachPartnerFileMutation = () => {
  const { afterDone, afterRefusal } = useReadFilesAgain();
  return useMutation({
    mutationFn: attachPartnerFile,
    onSuccess: (_attachment, { partnerId }) => {
      void afterDone(partnerId);
    },
    onError: (error, { partnerId }) => afterRefusal(error, partnerId),
  });
};

/**
 * "Lưu" of a row (FIN-21 UC-05 A3). `onDone` comes last, even once the page was left
 * (`useUpdatePartnerMutation`).
 */
export const useUpdatePartnerAttachmentMutation = (onDone: () => void) => {
  const { afterDone, afterRefusal } = useReadFilesAgain();
  return useMutation({
    mutationFn: updatePartnerAttachment,
    onSuccess: async (_attachment, { partnerId }) => {
      await afterDone(partnerId);
      onDone();
    },
    onError: (error, { partnerId }) => afterRefusal(error, partnerId),
  });
};

/** "Gỡ" (FIN-21 UC-07). `onDone`: as above. */
export const useRemovePartnerAttachmentMutation = (onDone: () => void) => {
  const { afterDone, afterRefusal } = useReadFilesAgain();
  return useMutation({
    mutationFn: removePartnerAttachment,
    onSuccess: async (_nothing, { partnerId }) => {
      await afterDone(partnerId);
      onDone();
    },
    onError: (error, { partnerId }) => afterRefusal(error, partnerId),
  });
};

/** The file of a row, to show or to save: never kept in the cache. */
export const usePartnerAttachmentFileMutation = () =>
  useMutation({ mutationFn: getPartnerAttachmentFile, gcTime: 0 });
