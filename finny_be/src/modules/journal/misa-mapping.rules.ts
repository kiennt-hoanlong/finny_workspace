import { EMisaChoiceStatus, EMisaTransferMode } from '@finny/shared';

/** What a rule asks of a line; `null` on a rule asks nothing. */
export interface IMisaRuleConditions {
  expenseItemId: string | null;
  departmentId: string | null;
  partnerId: string | null;
  currencyCode: string | null;
}

/** A mapping rule of FIN-02 as an export reads it: shared by the group, or the company's own. */
export interface IMisaMappingRule extends IMisaRuleConditions {
  id: string;
  accountId: string;
  isOwn: boolean;
  transferMode: EMisaTransferMode;
  misaAccountCode: string | null;
  choiceStatus: EMisaChoiceStatus;
  effectiveFrom: string;
  effectiveTo: string | null;
  isDefault: boolean;
  priority: number;
  createdAt: string;
}

/** A line of an entry as far as its MISA account is concerned. */
export interface IMisaRuleLine extends IMisaRuleConditions {
  accountId: string;
  postingDate: string;
}

export const EMisaRuleOutcome = {
  /** The line goes to `misaAccountCode`. */
  Transfer: 'transfer',
  /** QT-29 c: MISA has no such account, the whole entry is typed by hand. */
  Manual: 'manual',
  /** QT-30: nobody confirmed the rule yet. */
  Unconfirmed: 'unconfirmed',
  /** QT-33 d: no default rule is in force on the posting date. */
  Missing: 'missing',
} as const;

export type TMisaRuleChoice =
  | { outcome: typeof EMisaRuleOutcome.Transfer; ruleId: string; misaAccountCode: string }
  | { outcome: typeof EMisaRuleOutcome.Manual; ruleId: string }
  | { outcome: typeof EMisaRuleOutcome.Unconfirmed }
  | { outcome: typeof EMisaRuleOutcome.Missing };

export type TMisaRulePicker = (line: IMisaRuleLine) => TMisaRuleChoice;

const CONDITIONS = ['expenseItemId', 'departmentId', 'partnerId', 'currencyCode'] as const;

const compare = <T extends string | number>(a: T, b: T): number => {
  if (a === b) return 0;
  return a < b ? -1 : 1;
};

/**
 * The order rules are tried in: those with a condition before the defaults, which are for the lines
 * no condition matches (QT-28 c); among either, the company's own before the shared ones, then by
 * "thứ tự xét", then the one made first (QT-31 b).
 */
const compareRules = (a: IMisaMappingRule, b: IMisaMappingRule): number =>
  Number(a.isDefault) - Number(b.isDefault) ||
  Number(b.isOwn) - Number(a.isOwn) ||
  a.priority - b.priority ||
  compare(a.createdAt, b.createdAt) ||
  compare(a.id, b.id);

const isInForce = ({ effectiveFrom, effectiveTo }: IMisaMappingRule, day: string): boolean =>
  effectiveFrom <= day && (effectiveTo === null || day <= effectiveTo);

const matches = (rule: IMisaMappingRule, line: IMisaRuleLine): boolean =>
  CONDITIONS.every((name) => rule[name] === null || rule[name] === line[name]);

/** The account and those above it, nearest first. Data that holds a cycle ends the walk. */
const climb = (accountId: string, parentOf: ReadonlyMap<string, string | null>): string[] => {
  const path: string[] = [];
  let current: string | null | undefined = accountId;
  while (current && !path.includes(current)) {
    path.push(current);
    current = parentOf.get(current);
  }
  return path;
};

const toChoice = (rule: IMisaMappingRule): TMisaRuleChoice => {
  if (rule.choiceStatus === EMisaChoiceStatus.NotChosen) {
    return { outcome: EMisaRuleOutcome.Unconfirmed };
  }
  if (rule.transferMode === EMisaTransferMode.NoTransfer) {
    return { outcome: EMisaRuleOutcome.Manual, ruleId: rule.id };
  }
  // The database refuses a settled "Chuyển sang MISA" without its account: not settled after all.
  return rule.misaAccountCode === null
    ? { outcome: EMisaRuleOutcome.Unconfirmed }
    : {
        outcome: EMisaRuleOutcome.Transfer,
        ruleId: rule.id,
        misaAccountCode: rule.misaAccountCode,
      };
};

/**
 * How a line finds its MISA account on its posting date (FIN-02 QT-28, QT-30 g, QT-31 b).
 *
 * The rules are those of the account itself or, when it has none, of the nearest account above that
 * has some, confirmed or not. An account whose rules have all ended still has rules: it is told
 * about, never sent quietly to the MISA account of its parent. A rule that starts later is none yet.
 *
 * An account without a default rule in force is blocked even when a condition matches (QT-33 a,
 * UC 4.6 acceptance test 1): the next line may match none.
 */
export const createMisaRulePicker = (
  rules: readonly IMisaMappingRule[],
  parentOf: ReadonlyMap<string, string | null>,
): TMisaRulePicker => {
  const byAccount = new Map<string, IMisaMappingRule[]>();
  [...rules].sort(compareRules).forEach((rule) => {
    byAccount.set(rule.accountId, [...(byAccount.get(rule.accountId) ?? []), rule]);
  });
  return (line) => {
    const started = climb(line.accountId, parentOf)
      .map((id) =>
        (byAccount.get(id) ?? []).filter(({ effectiveFrom }) => effectiveFrom <= line.postingDate),
      )
      .find((found) => found.length > 0);
    const inForce = (started ?? []).filter((rule) => isInForce(rule, line.postingDate));
    const applied = inForce.find((rule) => matches(rule, line));
    return applied === undefined || !inForce.some(({ isDefault }) => isDefault)
      ? { outcome: EMisaRuleOutcome.Missing }
      : toChoice(applied);
  };
};
