import { apiClient, composeConfirmPasswordHeaders } from '@/lib';

import {
  larkLinkCandidateSchema,
  larkLinkStartSchema,
  larkLinkStatusSchema,
  larkUnlinkResultSchema,
} from './schemas';

import type {
  ILarkLinkCandidate,
  ILarkLinkReturn,
  ILarkLinkStart,
  ILarkLinkStatus,
  ILarkUnlinkRequest,
  ILarkUnlinkResult,
} from '@finny/shared';

const OWN_LINK = '/me/lark-link';

/** The Lark account the signed-in user is linked to, and whether Lark is connected at all. */
export const getOwnLarkLink = async (): Promise<ILarkLinkStatus> =>
  apiClient(OWN_LINK, larkLinkStatusSchema);

/** Step 3 of UC-03: the password is checked, then the browser is told where Lark signs in. */
export const startLarkLink = async (password: string): Promise<ILarkLinkStart> =>
  apiClient(`${OWN_LINK}/start`, larkLinkStartSchema, {
    method: 'POST',
    body: '{}',
    headers: composeConfirmPasswordHeaders(password),
  });

/** Step 4: what Lark sent back, checked by the server; the account to confirm comes back. */
export const readLarkReturn = async (input: ILarkLinkReturn): Promise<ILarkLinkCandidate> =>
  apiClient(`${OWN_LINK}/return`, larkLinkCandidateSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });

/** Step 6: "Liên kết" or "Đổi liên kết". */
export const confirmLarkLink = async (token: string): Promise<ILarkLinkStatus> =>
  apiClient(`${OWN_LINK}/confirm`, larkLinkStatusSchema, {
    method: 'POST',
    body: JSON.stringify({ token }),
  });

/** UC-03 A5: the user removes their own link. */
export const removeOwnLarkLink = async (
  input: ILarkUnlinkRequest,
  password: string,
): Promise<ILarkUnlinkResult> =>
  apiClient(`${OWN_LINK}/remove`, larkUnlinkResultSchema, {
    method: 'POST',
    body: JSON.stringify(input),
    headers: composeConfirmPasswordHeaders(password),
  });

/** FIN-01 "Luồng gỡ liên kết Lark": an administrator removes the link of someone else. */
export const removeUserLarkLink = async (
  userId: string,
  input: ILarkUnlinkRequest,
): Promise<ILarkUnlinkResult> =>
  apiClient(`/users/${encodeURIComponent(userId)}/lark-link/remove`, larkUnlinkResultSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });
