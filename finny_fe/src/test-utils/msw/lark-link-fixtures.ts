import { ELarkLinkSource } from '@finny/shared';

import type { ILarkLink, ILarkLinkCandidate, ILarkLinkStatus } from '@finny/shared';

/** A link its owner confirmed: it signs them in (Figma 3207:150878). */
export const larkLinkFixture: ILarkLink = {
  displayName: 'Kế toán trưởng',
  email: 'ktt.lark@hoanlong.vn',
  openId: 'ou_3b7e92a1',
  source: ELarkLinkSource.Self,
  canSignIn: true,
};

export const larkLinkStatusFixture: ILarkLinkStatus = {
  isLarkConnected: true,
  link: larkLinkFixture,
  linkedSinceLastLogin: null,
};

export const unlinkedStatusFixture: ILarkLinkStatus = {
  isLarkConnected: true,
  link: null,
  linkedSinceLastLogin: null,
};

/** The account Lark named for a first link. */
export const larkCandidateFixture: ILarkLinkCandidate = {
  token: 'candidate-token',
  displayName: 'Kế toán trưởng',
  email: 'ktt.lark@hoanlong.vn',
  openId: 'ou_3b7e92a1',
  replacesDisplayName: null,
};
