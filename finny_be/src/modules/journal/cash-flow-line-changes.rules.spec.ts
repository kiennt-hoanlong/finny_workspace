import { ECashFlowClassification, ECashFlowIndicatorSource } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { isAssignedBy, isSplitBy, lastChangeOf } from './cash-flow-line-changes.rules';

const { Classified, Excluded } = ECashFlowClassification;
const { Accountant, Auto } = ECashFlowIndicatorSource;

const at = (time: string) => new Date(`2027-01-12T${time}:00.000Z`);
const save = { actorId: 'lan', reason: 'Trả lãi vay' };
const toInterest = { classification: Classified, indicatorId: 'interest' } as const;
const toNothing = { classification: Excluded, indicatorId: null } as const;

const lineOf = (over: object = {}) => ({
  id: 'part-1',
  amount: new Prisma.Decimal(12_000_000),
  ...toInterest,
  source: Accountant,
  editedById: 'lan',
  editedAt: at('03:05'),
  editReason: 'Trả lãi vay',
  ...over,
});

describe('A save of a cash line sent again (FIN-01 mục 6 dòng 7)', () => {
  const isRepeated = (line = lineOf(), group = [line], askedIds = ['part-1']) =>
    isAssignedBy(line, { group, askedIds }, toInterest, save);

  it('is known by who saved, what they chose and why', () => {
    expect(isRepeated()).toBe(true);
    expect(isRepeated(lineOf({ editedById: 'hai' }))).toBe(false);
    expect(isRepeated(lineOf({ editReason: null }))).toBe(false);
    expect(isRepeated(lineOf({ indicatorId: 'loan' }))).toBe(false);
    expect(isRepeated(lineOf(toNothing))).toBe(false);
    expect(isRepeated(lineOf({ source: Auto, editedById: null, editReason: null }))).toBe(false);
  });

  it('is not a split since, whose first part has the same indicator', () => {
    const line = lineOf();
    const rest = lineOf({ id: 'part-2', ...toNothing });

    expect(isRepeated(line, [line, rest])).toBe(false);
    // The other part was given its indicator before, or after.
    expect(isRepeated(line, [line, { ...rest, editedAt: at('03:01') }])).toBe(true);
    // Both parts were ticked for one assignment.
    expect(isRepeated(line, [line, rest], ['part-1', 'part-2'])).toBe(true);
  });

  it('of a split is a group made of the same parts, in the same order', () => {
    const parts = [
      { ...toInterest, amount: 12_000_000 },
      { ...toNothing, amount: 8_000_000 },
    ];
    const rest = lineOf({ id: 'part-2', ...toNothing, amount: new Prisma.Decimal(8_000_000) });

    expect(isSplitBy([lineOf(), rest], parts, save)).toBe(true);
    expect(isSplitBy([rest, lineOf()], parts, save)).toBe(false);
    expect(isSplitBy([lineOf()], parts, save)).toBe(false);
    expect(isSplitBy([], parts, save)).toBe(false);
    expect(isSplitBy([lineOf(), { ...rest, editedById: 'hai' }], parts, save)).toBe(false);
    expect(
      isSplitBy([lineOf(), { ...rest, amount: new Prisma.Decimal(7_000_000) }], parts, save),
    ).toBe(false);
  });
});

describe('What moved a cash line since it was read (UC 4.14, 4c)', () => {
  const entry = { updatedById: 'hai', updatedAt: at('03:00') };

  it('is the later of the change of its entry and that of its indicator', () => {
    expect(lastChangeOf(entry, [lineOf()])).toEqual({
      isOfEntry: false,
      actorId: 'lan',
      at: at('03:05'),
    });
    expect(lastChangeOf({ ...entry, updatedAt: at('03:10') }, [lineOf()])).toEqual({
      isOfEntry: true,
      actorId: 'hai',
      at: at('03:10'),
    });
    expect(lastChangeOf(entry, [lineOf({ editedAt: null, editedById: null })])).toEqual({
      isOfEntry: true,
      actorId: 'hai',
      at: at('03:00'),
    });
  });

  it('is the last change of any part of its group', () => {
    const parts = [
      lineOf(),
      lineOf({ id: 'part-2', editedById: 'hoa', editedAt: at('03:09') }),
      lineOf({ id: 'part-3', editedAt: at('03:07') }),
    ];

    expect(lastChangeOf(entry, parts)).toMatchObject({ actorId: 'hoa', at: at('03:09') });
  });
});
