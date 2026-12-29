import { ELarkLinkSource } from '@finny/shared';
import { Prisma } from '@prisma/client';

/** The columns of a link other code may see. */
export const LARK_LINK_SELECT = {
  id: true,
  userId: true,
  openId: true,
  unionId: true,
  source: true,
  canSignIn: true,
  displayName: true,
  larkEmail: true,
  confirmedAt: true,
  createdAt: true,
} as const satisfies Prisma.LarkLinkSelect;

type TLarkLinkRow = Prisma.LarkLinkGetPayload<{ select: typeof LARK_LINK_SELECT }>;

export interface ILarkLinkView extends Omit<TLarkLinkRow, 'source'> {
  source: ELarkLinkSource;
}

export const toLarkLinkView = (row: TLarkLinkRow): ILarkLinkView => ({
  ...row,
  source: row.source as ELarkLinkSource,
});

/** A Lark account as Lark described it when the link was made. */
export interface ILarkIdentity {
  openId: string;
  unionId: string;
  displayName: string;
  email: string | null;
}
