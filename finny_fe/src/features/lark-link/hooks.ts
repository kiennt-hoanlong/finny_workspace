import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { confirmLarkLink } from './api';
import { larkCandidateOptions, larkLinkKeys, ownLarkLinkOptions } from './queries';

import type { ILarkLinkReturn } from '@finny/shared';

/** The Lark account of the signed-in user; asks nothing while `isEnabled` is `false`. */
export const useOwnLarkLinkQuery = (isEnabled = true) =>
  useQuery({ ...ownLarkLinkOptions, enabled: isEnabled });

/** The account Lark named for this round of linking, as the server checked it. */
export const useLarkCandidateQuery = (input: ILarkLinkReturn) =>
  useQuery(larkCandidateOptions(input));

/** "Liên kết" or "Đổi liên kết": the screen then shows the account the server saved. */
export const useConfirmLarkLinkMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: confirmLarkLink,
    onSuccess: (status) => queryClient.setQueryData(larkLinkKeys.own(), status),
  });
};
