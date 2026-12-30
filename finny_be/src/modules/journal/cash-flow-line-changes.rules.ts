import {
  ECashFlowIndicatorSource,
  ICashFlowIndicatorChoice,
  ICashFlowSplitPartInput,
} from '@finny/shared';
import { TCashFlowGroupLine } from './cash-flow-line-group';

/** Who gave a cash line its indicator, when and why. */
type TChosenLine = Pick<
  TCashFlowGroupLine,
  'id' | 'classification' | 'indicatorId' | 'source' | 'editedById' | 'editedAt' | 'editReason'
>;

/** Who saves, and the "Lý do" they give. */
export interface ICashFlowSave {
  actorId: string;
  reason: string | null;
}

/** An entry as its last change left it. */
export interface ICashFlowEntryChange {
  updatedAt: Date;
  updatedById: string;
}

/** What was last done to a cash line: to its indicator, or to its entry. */
export interface ICashFlowLastChange {
  isOfEntry: boolean;
  actorId: string;
  at: Date;
}

const isChosenBy = (
  line: TChosenLine,
  choice: ICashFlowIndicatorChoice,
  { actorId, reason }: ICashFlowSave,
): boolean =>
  line.source === ECashFlowIndicatorSource.Accountant &&
  line.editedById === actorId &&
  line.editReason === reason &&
  line.classification === choice.classification &&
  line.indicatorId === choice.indicatorId;

/**
 * FIN-01 mục 6 dòng 7: the line stands as this very save leaves it, by the same person: the save sent
 * again, its answer lost or its button pressed twice. It is told as saved, and nothing is written.
 *
 * Every line of a save is written at one moment. A part written with one of its group that the save
 * does not ask for (`askedIds`) was split since: another change, whatever the indicator of the part.
 */
export const isAssignedBy = (
  line: TChosenLine,
  { group, askedIds }: { group: readonly TChosenLine[]; askedIds: readonly string[] },
  choice: ICashFlowIndicatorChoice,
  save: ICashFlowSave,
): boolean =>
  isChosenBy(line, choice, save) &&
  group.every(
    ({ id, editedAt }) => askedIds.includes(id) || editedAt?.getTime() !== line.editedAt?.getTime(),
  );

/** The same of a split: the group, by part number, is made of the parts sent. */
export const isSplitBy = (
  group: readonly (TChosenLine & Pick<TCashFlowGroupLine, 'amount'>)[],
  parts: readonly ICashFlowSplitPartInput[],
  save: ICashFlowSave,
): boolean =>
  group.length === parts.length &&
  parts.every((part, index) => {
    const line = group[index];
    return line !== undefined && line.amount.equals(part.amount) && isChosenBy(line, part, save);
  });

/**
 * What moved the lines since they were read. An amendment builds the lines of the entry again, and
 * keeps who chose an indicator and when: of the two changes, the later is the one to tell.
 */
export const lastChangeOf = (
  entry: ICashFlowEntryChange,
  lines: readonly Pick<TCashFlowGroupLine, 'editedAt' | 'editedById'>[],
): ICashFlowLastChange =>
  lines.reduce<ICashFlowLastChange>(
    (last, { editedAt, editedById }) =>
      editedAt !== null && editedById !== null && editedAt > last.at
        ? { isOfEntry: false, actorId: editedById, at: editedAt }
        : last,
    { isOfEntry: true, actorId: entry.updatedById, at: entry.updatedAt },
  );
