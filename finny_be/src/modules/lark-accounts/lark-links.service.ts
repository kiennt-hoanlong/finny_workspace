import { ELarkLinkEndReason, ELarkLinkSource, LARK_NAME_MAX_LENGTH } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma, UserStatus } from '@prisma/client';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { ILarkIdentity, ILarkLinkView, LARK_LINK_SELECT, toLarkLinkView } from './lark-link.view';

/** Who holds a Lark account now, and whether that keeps another user from taking it. */
export interface ILarkAccountHolder {
  link: ILarkLinkView;
  /** FIN-04 "Người dùng Đã khóa": the link of a locked account stops nobody. */
  isHolderLocked: boolean;
}

const cut = (value: string): string => Array.from(value).slice(0, LARK_NAME_MAX_LENGTH).join('');

/**
 * The one door to `lark_links`: the Lark account of a user (FIN-04 "Liên kết tài khoản Lark của
 * người dùng"). A user has one current link and a Lark account one current user; the two partial
 * unique indexes of the table decide when two requests meet. An ended link stays as history.
 */
@Injectable()
export class LarkLinksService {
  constructor(private readonly prisma: PrismaService) {}

  async findCurrentOf(
    userId: string,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<ILarkLinkView | null> {
    const link = await tx.larkLink.findFirst({
      where: { userId, endedAt: null },
      select: LARK_LINK_SELECT,
    });
    return link && toLarkLinkView(link);
  }

  /** The current link of a Lark account, with whether its holder is locked. */
  async findHolderOf(
    openId: string,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<ILarkAccountHolder | null> {
    const link = await tx.larkLink.findFirst({
      where: { openId, endedAt: null },
      select: { ...LARK_LINK_SELECT, user: { select: { status: true } } },
    });
    if (!link) {
      return null;
    }
    const { user, ...row } = link;
    return { link: toLarkLinkView(row), isHolderLocked: user.status === UserStatus.LOCKED };
  }

  /**
   * FIN-04 A4: Finny found the account by the login email while sending a notice. Answers the
   * link to send to, or `null` when the account belongs to another user who is not locked (E3).
   * A locked holder gives the account up; their link stays as history.
   */
  async saveEmailMatch(userId: string, identity: ILarkIdentity): Promise<ILarkLinkView | null> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const own = await this.findCurrentOf(userId, tx);
        if (own) {
          return own;
        }
        const holder = await this.findHolderOf(identity.openId, tx);
        if (holder && !holder.isHolderLocked) {
          return null;
        }
        if (holder) {
          await this.end(tx, holder.link.id, ELarkLinkEndReason.TakenOver, new Date());
        }
        return this.create(tx, userId, identity, ELarkLinkSource.EmailMatch, null);
      });
    } catch (error) {
      if (!isUniqueViolation(error)) {
        throw error;
      }
      // Another send linked one of the two at the same moment: what is saved now decides.
      const own = await this.findCurrentOf(userId);
      return own?.openId === identity.openId ? own : null;
    }
  }

  /** A new current link. The caller ended whatever stood in its way, in the same transaction. */
  async create(
    tx: Prisma.TransactionClient,
    userId: string,
    { openId, unionId, displayName, email }: ILarkIdentity,
    source: ELarkLinkSource,
    createdById: string | null,
    now: Date = new Date(),
  ): Promise<ILarkLinkView> {
    const isSelf = source === ELarkLinkSource.Self;
    const link = await tx.larkLink.create({
      data: {
        userId,
        openId,
        unionId,
        source,
        canSignIn: isSelf,
        displayName: cut(displayName),
        larkEmail: email,
        createdById,
        confirmedAt: isSelf ? now : null,
      },
      select: LARK_LINK_SELECT,
    });
    return toLarkLinkView(link);
  }

  /** Ends a current link. Answers whether it was still current: only one caller ends it. */
  async end(
    tx: Prisma.TransactionClient,
    linkId: string,
    endReason: ELarkLinkEndReason,
    now: Date,
  ): Promise<boolean> {
    const { count } = await tx.larkLink.updateMany({
      where: { id: linkId, endedAt: null },
      data: { endedAt: now, endReason, canSignIn: false },
    });
    return count > 0;
  }

  /** The owner confirmed the account an email match had found: it becomes their own link. */
  async confirm(
    tx: Prisma.TransactionClient,
    linkId: string,
    { displayName, email }: Pick<ILarkIdentity, 'displayName' | 'email'>,
    userId: string,
    now: Date,
  ): Promise<ILarkLinkView | null> {
    const { count } = await tx.larkLink.updateMany({
      where: { id: linkId, userId, endedAt: null },
      data: {
        source: ELarkLinkSource.Self,
        canSignIn: true,
        confirmedAt: now,
        createdById: userId,
        displayName: cut(displayName),
        larkEmail: email,
      },
    });
    return count > 0 ? this.findCurrentOf(userId, tx) : null;
  }

  /**
   * FIN-04 "Tài khoản chuyển Đã khóa": the link still receives notices and no longer signs in,
   * until its owner confirms it again.
   */
  async forbidSignIn(tx: Prisma.TransactionClient, userId: string): Promise<void> {
    await tx.larkLink.updateMany({
      where: { userId, endedAt: null, canSignIn: true },
      data: { canSignIn: false },
    });
  }
}
