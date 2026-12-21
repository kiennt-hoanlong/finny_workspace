import { EMisaChoiceStatus, EMisaTransferMode } from '@finny/shared';
import {
  createMisaRulePicker,
  EMisaRuleOutcome,
  IMisaMappingRule,
  IMisaRuleLine,
} from './misa-mapping.rules';

const { Transfer, Manual, Unconfirmed, Missing } = EMisaRuleOutcome;

/** 642 over 6427 over 64271. */
const CHART = new Map([
  ['642', null],
  ['6427', '642'],
  ['64271', '6427'],
]);

const ruleOf = (id: string, over: Partial<IMisaMappingRule> = {}): IMisaMappingRule => ({
  id,
  accountId: '6427',
  isOwn: false,
  transferMode: EMisaTransferMode.Transfer,
  misaAccountCode: id,
  choiceStatus: EMisaChoiceStatus.UsingSuggestion,
  effectiveFrom: '2027-01-01',
  effectiveTo: null,
  isDefault: false,
  priority: 1,
  expenseItemId: null,
  departmentId: null,
  partnerId: null,
  currencyCode: null,
  createdAt: '2026-12-01T00:00:00.000Z',
  ...over,
});
const defaultOf = (id: string, over: Partial<IMisaMappingRule> = {}): IMisaMappingRule =>
  ruleOf(id, { isDefault: true, ...over });

const lineOf = (over: Partial<IMisaRuleLine> = {}): IMisaRuleLine => ({
  accountId: '6427',
  postingDate: '2027-01-15',
  expenseItemId: 'rent',
  departmentId: 'office',
  partnerId: 'song-hong',
  currencyCode: 'VND',
  ...over,
});

const pick = (rules: IMisaMappingRule[], over: Partial<IMisaRuleLine> = {}) =>
  createMisaRulePicker(rules, CHART)(lineOf(over));

const transferTo = (ruleId: string) => ({
  outcome: Transfer,
  ruleId,
  misaAccountCode: ruleId,
});

describe('the MISA account of a line (FIN-02 QT-28 to QT-31)', () => {
  it('is that of the first rule whose condition matches, else of the default one', () => {
    const rules = [
      defaultOf('default'),
      ruleOf('rent', { expenseItemId: 'rent', priority: 2 }),
      ruleOf('dollars', { currencyCode: 'USD' }),
    ];
    expect(pick(rules)).toEqual(transferTo('rent'));
    expect(pick(rules, { currencyCode: 'USD' })).toEqual(transferTo('dollars'));
    expect(pick(rules, { expenseItemId: null })).toEqual(transferTo('default'));
  });

  it('needs every condition of a rule', () => {
    const rules = [
      defaultOf('default'),
      ruleOf('both', { departmentId: 'office', partnerId: 'song-hong' }),
    ];
    expect(pick(rules)).toEqual(transferTo('both'));
    expect(pick(rules, { partnerId: 'minh-an' })).toEqual(transferTo('default'));
    expect(pick(rules, { departmentId: null })).toEqual(transferTo('default'));
  });

  it('takes the rules of the company before the shared ones, whatever their order (QT-31 b)', () => {
    const rules = [
      defaultOf('shared default'),
      defaultOf('own default', { isOwn: true, priority: 9 }),
      ruleOf('shared', { expenseItemId: 'rent', priority: 1 }),
      ruleOf('own', { expenseItemId: 'rent', priority: 5, isOwn: true }),
    ];
    expect(pick(rules)).toEqual(transferTo('own'));
    expect(pick(rules, { expenseItemId: null })).toEqual(transferTo('own default'));
  });

  it('takes the rule made first when two of the same order match', () => {
    const rules = [
      defaultOf('default'),
      ruleOf('later', { departmentId: 'office', createdAt: '2026-12-02T00:00:00.000Z' }),
      ruleOf('earlier', { expenseItemId: 'rent', createdAt: '2026-12-01T08:00:00.000Z' }),
    ];
    expect(pick(rules)).toEqual(transferTo('earlier'));
  });

  it('is found on the posting date, both ends of a rule included', () => {
    const rules = [
      defaultOf('old', { effectiveFrom: '2026-01-01', effectiveTo: '2027-01-14' }),
      defaultOf('new', { effectiveFrom: '2027-01-15' }),
    ];
    expect(pick(rules, { postingDate: '2027-01-14' })).toEqual(transferTo('old'));
    expect(pick(rules, { postingDate: '2027-01-15' })).toEqual(transferTo('new'));
  });

  describe('for an account under others (QT-30 g)', () => {
    it('comes from the nearest account above that has a rule', () => {
      const rules = [defaultOf('of 642', { accountId: '642' }), defaultOf('of 6427')];
      expect(pick(rules, { accountId: '64271' })).toEqual(transferTo('of 6427'));
      expect(pick([rules[0]!], { accountId: '64271' })).toEqual(transferTo('of 642'));
    });

    it('waits for the rule of that account to be confirmed, not for the one above it', () => {
      const rules = [
        defaultOf('of 642', { accountId: '642' }),
        defaultOf('of 6427', { choiceStatus: EMisaChoiceStatus.NotChosen }),
      ];
      expect(pick(rules, { accountId: '64271' })).toEqual({ outcome: Unconfirmed });
    });

    it('is not that of the parent when the rules of the account have ended', () => {
      const rules = [
        defaultOf('of 642', { accountId: '642' }),
        defaultOf('of 6427', { effectiveTo: '2027-01-10' }),
      ];
      expect(pick(rules)).toEqual({ outcome: Missing });
      expect(pick(rules, { postingDate: '2027-01-10' })).toEqual(transferTo('of 6427'));
    });

    it('is that of the parent until the first rule of the account starts', () => {
      const rules = [
        defaultOf('of 642', { accountId: '642' }),
        defaultOf('of 6427', { effectiveFrom: '2027-02-01' }),
      ];
      expect(pick(rules)).toEqual(transferTo('of 642'));
    });

    it('ends on a chart that holds a cycle', () => {
      const cycle = new Map([
        ['a', 'b'],
        ['b', 'a'],
      ]);
      expect(createMisaRulePicker([], cycle)(lineOf({ accountId: 'a' }))).toEqual({
        outcome: Missing,
      });
    });
  });

  it('is missing without a default rule in force, even when a condition matches (UC 4.6)', () => {
    expect(pick([])).toEqual({ outcome: Missing });
    expect(pick([ruleOf('rent', { expenseItemId: 'rent' })])).toEqual({ outcome: Missing });
  });

  it('sends the entry to be typed by hand under "Không chuyển", once that is confirmed', () => {
    const none = { transferMode: EMisaTransferMode.NoTransfer, misaAccountCode: null };
    expect(pick([defaultOf('none', none)])).toEqual({ outcome: Manual, ruleId: 'none' });
    expect(
      pick([defaultOf('none', { ...none, choiceStatus: EMisaChoiceStatus.NotChosen })]),
    ).toEqual({ outcome: Unconfirmed });
  });
});
