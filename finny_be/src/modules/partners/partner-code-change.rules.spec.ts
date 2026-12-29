import {
  ECompanyRole,
  EPartnerCodeChangeSkipReason,
  EPartnerCodeChangeStepStatus,
  TPartnerCodeChangeStepRole,
} from '@finny/shared';
import {
  areCodeChangeStepsDone,
  checkCodeChangeTurn,
  decideCodeChangeReminder,
  findCodeChangeViewerRights,
  findLastResortMarks,
  findWaitingSince,
  findWaitingStepDeciderIds,
  ICodeChangeDeciders,
  ICodeChangeDecision,
  ICodeChangeFacts,
  ICodeChangeStepState,
  ICodeChangeTurn,
  IStepRoleHolder,
  resolveCodeChangeSteps,
  toFallbackOrder,
} from './partner-code-change.rules';

const { ChiefAccountant, Ceo, Accountant } = ECompanyRole;
const { Skipped, Waiting, Upcoming, Approved, Rejected, Undecided } = EPartnerCodeChangeStepStatus;
const { SubmitterHoldsRole, NoOtherHolder, RemindedTwice } = EPartnerCodeChangeSkipReason;

const HOAN_LONG = 'hoan-long';
const MINDRA = 'mindra';

const holder = (
  userId: string,
  role: TPartnerCodeChangeStepRole,
  companyId = HOAN_LONG,
): IStepRoleHolder => ({ userId, role, companyId });

/** Hoàn Long and Mindra each with a chief accountant and a CEO. */
const deciders = (holders: IStepRoleHolder[] = []): ICodeChangeDeciders => ({
  holders,
  fallbackCompanyIds: [HOAN_LONG, MINDRA],
});

const FULL = deciders([
  holder('ktt-hl', ChiefAccountant),
  holder('tgd-hl', Ceo),
  holder('ktt-md', ChiefAccountant, MINDRA),
  holder('gd-md', Ceo, MINDRA),
]);

const facts = (change: Partial<ICodeChangeFacts> = {}): ICodeChangeFacts => ({
  isPending: true,
  companyId: HOAN_LONG,
  submittedById: 'ke-toan',
  submitterRoles: [Accountant],
  decisions: [],
  isChiefAccountantPassedOn: false,
  ...change,
});

const approval = (
  role: TPartnerCodeChangeStepRole,
  decidedById: string,
  companyId = HOAN_LONG,
): ICodeChangeDecision => ({ role, isApproved: true, companyId, decidedById });

const rejection = (role: TPartnerCodeChangeStepRole, decidedById: string): ICodeChangeDecision => ({
  ...approval(role, decidedById),
  isApproved: false,
});

/** The steps without their decisions, which the tests name through `status`. */
const shapeOf = (steps: ICodeChangeStepState[]): Omit<ICodeChangeStepState, 'decision'>[] =>
  steps.map(({ role, companyId, status, skipReason }) => ({ role, companyId, status, skipReason }));

/** Whose turn it is, of the steps as they stand. */
const decidersOf = (change: ICodeChangeFacts, who: ICodeChangeDeciders): string[] =>
  findWaitingStepDeciderIds(change, resolveCodeChangeSteps(change, who), who);

const step = (
  role: TPartnerCodeChangeStepRole,
  status: EPartnerCodeChangeStepStatus,
  companyId = HOAN_LONG,
  skipReason: EPartnerCodeChangeSkipReason | null = null,
): Omit<ICodeChangeStepState, 'decision'> => ({ role, companyId, status, skipReason });

describe('toFallbackOrder (QT-24.2 b)', () => {
  const company = (id: string, state: { isRoot?: boolean; isActive?: boolean } = {}) => ({
    id,
    isRoot: false,
    isActive: true,
    ...state,
  });

  it('puts the root company first, then the others as given', () => {
    const companies = [company('a'), company('b'), company(HOAN_LONG, { isRoot: true })];

    expect(toFallbackOrder(companies)).toEqual([HOAN_LONG, 'a', 'b']);
    expect(toFallbackOrder([...companies].reverse())).toEqual([HOAN_LONG, 'b', 'a']);
  });

  it('leaves out an inactive company: its people only look (FIN-01 QT-16.2 a)', () => {
    const companies = [
      company(HOAN_LONG, { isRoot: true }),
      company(MINDRA, { isActive: false }),
      company('b'),
    ];

    expect(toFallbackOrder(companies)).toEqual([HOAN_LONG, 'b']);
  });
});

describe('resolveCodeChangeSteps', () => {
  it('waits for the chief accountant, then the CEO, of the request company (QT-24.2 b)', () => {
    const sent = facts();
    const afterChiefAccountant = facts({ decisions: [approval(ChiefAccountant, 'ktt-hl')] });

    expect(shapeOf(resolveCodeChangeSteps(sent, FULL))).toEqual([
      step(ChiefAccountant, Waiting),
      step(Ceo, Upcoming),
    ]);
    expect(shapeOf(resolveCodeChangeSteps(afterChiefAccountant, FULL))).toEqual([
      step(ChiefAccountant, Approved),
      step(Ceo, Waiting),
    ]);
  });

  it('takes the steps of the company the request was sent at', () => {
    const steps = resolveCodeChangeSteps(
      facts({ companyId: MINDRA, decisions: [approval(ChiefAccountant, 'ktt-md', MINDRA)] }),
      FULL,
    );

    expect(shapeOf(steps)).toEqual([
      step(ChiefAccountant, Approved, MINDRA),
      step(Ceo, Waiting, MINDRA),
    ]);
  });

  it('skips the step whose role the submitter held when sending (QT-24.3 a, b)', () => {
    const byChiefAccountant = facts({ submittedById: 'ktt-hl', submitterRoles: [ChiefAccountant] });
    const byCeo = facts({ submittedById: 'tgd-hl', submitterRoles: [Ceo] });

    expect(shapeOf(resolveCodeChangeSteps(byChiefAccountant, FULL))).toEqual([
      step(ChiefAccountant, Skipped, HOAN_LONG, SubmitterHoldsRole),
      step(Ceo, Waiting),
    ]);
    expect(shapeOf(resolveCodeChangeSteps(byCeo, FULL))).toEqual([
      step(ChiefAccountant, Waiting),
      step(Ceo, Skipped, HOAN_LONG, SubmitterHoldsRole),
    ]);
  });

  it('keeps the roles held when sending, whatever the submitter holds now', () => {
    const steps = resolveCodeChangeSteps(
      facts({ submittedById: 'ktt-hl', submitterRoles: [Accountant] }),
      FULL,
    );

    expect(shapeOf(steps)[0]).toEqual(step(ChiefAccountant, Skipped, HOAN_LONG, NoOtherHolder));
  });

  it('passes the chief accountant step on while nobody but the submitter holds the role (QT-24.2 e)', () => {
    const noChiefAccountant = deciders([holder('tgd-hl', Ceo)]);
    const onlyTheSubmitter = deciders([holder('ke-toan', ChiefAccountant), holder('tgd-hl', Ceo)]);

    expect(shapeOf(resolveCodeChangeSteps(facts(), noChiefAccountant))).toEqual([
      step(ChiefAccountant, Skipped, HOAN_LONG, NoOtherHolder),
      step(Ceo, Waiting),
    ]);
    expect(shapeOf(resolveCodeChangeSteps(facts(), onlyTheSubmitter))[0]).toEqual(
      step(ChiefAccountant, Skipped, HOAN_LONG, NoOtherHolder),
    );
  });

  it('passes the CEO step to Hoàn Long, then to the other company, when the request company has no CEO left (QT-24.2 b)', () => {
    const mindraRequest = facts({
      companyId: MINDRA,
      decisions: [approval(ChiefAccountant, 'ktt-md', MINDRA)],
    });
    const hoanLongRequest = facts({ decisions: [approval(ChiefAccountant, 'ktt-hl')] });
    const withoutMindraCeo = deciders([holder('tgd-hl', Ceo), holder('ktt-md', ChiefAccountant)]);
    const withoutHoanLongCeo = deciders([holder('gd-md', Ceo, MINDRA)]);

    expect(shapeOf(resolveCodeChangeSteps(mindraRequest, withoutMindraCeo))[1]).toEqual(
      step(Ceo, Waiting, HOAN_LONG),
    );
    expect(shapeOf(resolveCodeChangeSteps(hoanLongRequest, withoutHoanLongCeo))[1]).toEqual(
      step(Ceo, Waiting, MINDRA),
    );
  });

  it('shows where the CEO step will go while the chief accountant step waits', () => {
    const steps = resolveCodeChangeSteps(
      facts({ companyId: MINDRA }),
      deciders([holder('ktt-md', ChiefAccountant, MINDRA), holder('tgd-hl', Ceo)]),
    );

    expect(shapeOf(steps)).toEqual([
      step(ChiefAccountant, Waiting, MINDRA),
      step(Ceo, Upcoming, HOAN_LONG),
    ]);
  });

  it('never lets a request through with no step: a CEO submitting where no chief accountant is left goes to another CEO (Q16)', () => {
    const byMindraCeo = facts({ companyId: MINDRA, submittedById: 'gd-md', submitterRoles: [Ceo] });
    const byHoanLongCeo = facts({ submittedById: 'tgd-hl', submitterRoles: [Ceo] });
    const noChiefAccountant = deciders([holder('tgd-hl', Ceo), holder('gd-md', Ceo, MINDRA)]);

    expect(shapeOf(resolveCodeChangeSteps(byMindraCeo, noChiefAccountant))).toEqual([
      step(ChiefAccountant, Skipped, MINDRA, NoOtherHolder),
      step(Ceo, Waiting, HOAN_LONG),
    ]);
    expect(shapeOf(resolveCodeChangeSteps(byHoanLongCeo, noChiefAccountant))[1]).toEqual(
      step(Ceo, Waiting, MINDRA),
    );
  });

  it('gives the CEO step to the only CEO there is, who sent the request, once the chief accountant step passed on (QT-24.3 e)', () => {
    const passedOn = facts({
      submittedById: 'tgd-hl',
      submitterRoles: [Ceo],
      isChiefAccountantPassedOn: true,
    });
    const alone = deciders([holder('ktt-hl', ChiefAccountant), holder('tgd-hl', Ceo)]);

    expect(shapeOf(resolveCodeChangeSteps(passedOn, alone))).toEqual([
      step(ChiefAccountant, Skipped, HOAN_LONG, RemindedTwice),
      step(Ceo, Waiting),
    ]);
    expect(decidersOf(passedOn, alone)).toEqual(['tgd-hl']);
  });

  it('does the same where the company has no chief accountant (QT-24.3 e)', () => {
    const byCeo = facts({ submittedById: 'tgd-hl', submitterRoles: [Ceo] });
    const alone = deciders([holder('tgd-hl', Ceo)]);

    expect(shapeOf(resolveCodeChangeSteps(byCeo, alone))).toEqual([
      step(ChiefAccountant, Skipped, HOAN_LONG, NoOtherHolder),
      step(Ceo, Waiting),
    ]);
    expect(decidersOf(byCeo, alone)).toEqual(['tgd-hl']);
  });

  it('goes through the other companies in the order given', () => {
    const passedOn = facts({ isChiefAccountantPassedOn: true });
    const holders = [holder('gd-b', Ceo, 'cong-ty-b'), holder('gd-a', Ceo, 'cong-ty-a')];
    const inOrder = (fallbackCompanyIds: string[]) =>
      decidersOf(passedOn, { holders, fallbackCompanyIds });

    expect(inOrder([HOAN_LONG, 'cong-ty-a', 'cong-ty-b'])).toEqual(['gd-a']);
    expect(inOrder([HOAN_LONG, 'cong-ty-b', 'cong-ty-a'])).toEqual(['gd-b']);
  });

  it('sends the CEO step elsewhere when its only CEO approved the chief accountant step (QT-24.2 d)', () => {
    const dualRoles = deciders([
      holder('ktt-hl', ChiefAccountant),
      holder('ktt-hl', Ceo),
      holder('gd-md', Ceo, MINDRA),
    ]);

    const steps = resolveCodeChangeSteps(
      facts({ decisions: [approval(ChiefAccountant, 'ktt-hl')] }),
      dualRoles,
    );

    expect(shapeOf(steps)[1]).toEqual(step(Ceo, Waiting, MINDRA));
  });

  it('gives the CEO step to the submitter where the order ends, once nobody else is left (QT-24.3 e, UC 4.10 4g)', () => {
    // The example of UC 4.10 4g: the chief accountant of Mindra is the CEO of Hoàn Long too.
    const byMindraChief = facts({
      companyId: MINDRA,
      submittedById: 'ktt-md',
      submitterRoles: [ChiefAccountant],
    });
    const alone = [holder('ktt-md', ChiefAccountant, MINDRA), holder('ktt-md', Ceo)];
    const withMindraCeo = deciders([...alone, holder('gd-md', Ceo, MINDRA)]);

    expect(shapeOf(resolveCodeChangeSteps(byMindraChief, deciders(alone)))).toEqual([
      step(ChiefAccountant, Skipped, MINDRA, SubmitterHoldsRole),
      step(Ceo, Waiting, HOAN_LONG),
    ]);
    expect(shapeOf(resolveCodeChangeSteps(byMindraChief, withMindraCeo))[1]).toEqual(
      step(Ceo, Waiting, MINDRA),
    );
  });

  it('goes through every company for somebody else before it comes back to whoever approved the step before (QT-24.2 d)', () => {
    const approvedByCeoToBe = facts({ decisions: [approval(ChiefAccountant, 'ktt-hl')] });
    const alone = [holder('ktt-hl', ChiefAccountant), holder('ktt-hl', Ceo)];
    const withMindraCeo = deciders([...alone, holder('gd-md', Ceo, MINDRA)]);

    expect(shapeOf(resolveCodeChangeSteps(approvedByCeoToBe, deciders(alone)))[1]).toEqual(
      step(Ceo, Waiting, HOAN_LONG),
    );
    expect(decidersOf(approvedByCeoToBe, deciders(alone))).toEqual(['ktt-hl']);
    expect(shapeOf(resolveCodeChangeSteps(approvedByCeoToBe, withMindraCeo))[1]).toEqual(
      step(Ceo, Waiting, MINDRA),
    );
    expect(decidersOf(approvedByCeoToBe, withMindraCeo)).toEqual(['gd-md']);
  });

  it('comes back to whoever approved the step before, at another company, before the submitter (QT-24.2 d, QT-24.3 e)', () => {
    // An accountant sent it at Mindra, and has become its director since.
    const approved = facts({
      companyId: MINDRA,
      decisions: [approval(ChiefAccountant, 'ktt-md', MINDRA)],
    });
    const holders = deciders([holder('ke-toan', Ceo, MINDRA), holder('ktt-md', Ceo)]);

    expect(shapeOf(resolveCodeChangeSteps(approved, holders))[1]).toEqual(
      step(Ceo, Waiting, HOAN_LONG),
    );
    expect(decidersOf(approved, holders)).toEqual(['ktt-md']);
  });

  it('leaves the CEO step at the request company, whichever it is, while no company has an active CEO (QT-24.2 b)', () => {
    const noCeo = deciders([holder('ktt-hl', ChiefAccountant)]);
    const approved = facts({ decisions: [approval(ChiefAccountant, 'ktt-hl')] });
    const atMindra = facts({
      companyId: MINDRA,
      decisions: [approval(ChiefAccountant, 'ktt-md', MINDRA)],
    });

    expect(shapeOf(resolveCodeChangeSteps(facts(), noCeo))[1]).toEqual(
      step(Ceo, Upcoming, HOAN_LONG),
    );
    expect(shapeOf(resolveCodeChangeSteps(approved, noCeo))[1]).toEqual(
      step(Ceo, Waiting, HOAN_LONG),
    );
    expect(shapeOf(resolveCodeChangeSteps(atMindra, noCeo))[1]).toEqual(step(Ceo, Waiting, MINDRA));
    expect(areCodeChangeStepsDone(resolveCodeChangeSteps(approved, noCeo))).toBe(false);
  });

  it('keeps the company a step was decided at', () => {
    const steps = resolveCodeChangeSteps(
      facts({
        isPending: false,
        companyId: MINDRA,
        decisions: [approval(ChiefAccountant, 'ktt-md', MINDRA), approval(Ceo, 'tgd-hl')],
      }),
      FULL,
    );

    expect(shapeOf(steps)).toEqual([
      step(ChiefAccountant, Approved, MINDRA),
      step(Ceo, Approved, HOAN_LONG),
    ]);
    expect(steps[1].decision).toEqual(approval(Ceo, 'tgd-hl'));
  });

  it('leaves the steps nobody decided undecided once the request is closed', () => {
    const rejected = facts({ isPending: false, decisions: [rejection(ChiefAccountant, 'ktt-hl')] });
    const withdrawn = facts({ isPending: false });
    const withdrawnByCeo = facts({
      isPending: false,
      submittedById: 'tgd-hl',
      submitterRoles: [Ceo],
    });

    expect(shapeOf(resolveCodeChangeSteps(rejected, FULL))).toEqual([
      step(ChiefAccountant, Rejected),
      step(Ceo, Undecided),
    ]);
    expect(shapeOf(resolveCodeChangeSteps(withdrawn, FULL))).toEqual([
      step(ChiefAccountant, Undecided),
      step(Ceo, Undecided),
    ]);
    expect(shapeOf(resolveCodeChangeSteps(withdrawnByCeo, FULL))).toEqual([
      step(ChiefAccountant, Undecided),
      step(Ceo, Skipped, HOAN_LONG, SubmitterHoldsRole),
    ]);
  });

  it('remembers that the chief accountant step had passed on when the CEO decided', () => {
    const steps = resolveCodeChangeSteps(
      facts({ isPending: false, decisions: [rejection(Ceo, 'tgd-hl')] }),
      FULL,
    );

    expect(shapeOf(steps)).toEqual([
      step(ChiefAccountant, Skipped, HOAN_LONG, NoOtherHolder),
      step(Ceo, Rejected),
    ]);
  });
});

describe('a chief accountant step passed on (QT-24.2 e)', () => {
  it('shows the step skipped and lets the CEO decide, whoever holds the role now', () => {
    const passed = facts({ isChiefAccountantPassedOn: true });

    expect(shapeOf(resolveCodeChangeSteps(passed, FULL))).toEqual([
      step(ChiefAccountant, Skipped, HOAN_LONG, RemindedTwice),
      step(Ceo, Waiting),
    ]);
  });
});

describe('findWaitingStepDeciderIds (QT-24.4 a, c)', () => {
  it('names the holders of the waiting step, the submitter and the other step decider left out while somebody else can decide', () => {
    const holders = deciders([
      holder('ktt-hl', ChiefAccountant),
      holder('ktt-2', ChiefAccountant),
      holder('ke-toan', ChiefAccountant),
      holder('ktt-hl', Ceo),
      holder('tgd-hl', Ceo),
      holder('gd-md', Ceo, MINDRA),
    ]);
    const sent = facts();
    const approved = facts({ decisions: [approval(ChiefAccountant, 'ktt-hl')] });

    expect(decidersOf(sent, holders)).toEqual(['ktt-hl', 'ktt-2']);
    expect(decidersOf(approved, holders)).toEqual(['tgd-hl']);
  });

  it('names whoever approved the step before, then the submitter, only when nobody else is left (UC 4.10 4g)', () => {
    const approved = facts({ decisions: [approval(ChiefAccountant, 'ktt-hl')] });
    const submitter = holder('ke-toan', Ceo);
    const approver = holder('ktt-hl', Ceo);
    const other = holder('gd-md', Ceo, MINDRA);

    expect(decidersOf(approved, deciders([submitter, approver, other]))).toEqual(['gd-md']);
    expect(decidersOf(approved, deciders([submitter, approver]))).toEqual(['ktt-hl']);
    expect(decidersOf(approved, deciders([submitter]))).toEqual(['ke-toan']);
  });

  it('names nobody while no company has an active CEO, then whoever takes the role (QT-24.2 b)', () => {
    const approved = facts({ decisions: [approval(ChiefAccountant, 'ktt-hl')] });

    expect(decidersOf(approved, deciders([holder('ktt-hl', ChiefAccountant)]))).toEqual([]);
    expect(decidersOf(approved, deciders([holder('tgd-moi', Ceo)]))).toEqual(['tgd-moi']);
  });

  it('names nobody once the request is closed', () => {
    expect(decidersOf(facts({ isPending: false }), FULL)).toEqual([]);
  });
});

describe('decideCodeChangeReminder (QT-24.4, QT-24.2 e)', () => {
  /** A moment in Vietnam: `05/01 15:30` is 15:30 on 05/01/2027 there. */
  const vn = (dayMonth: string, time = '08:00'): Date => {
    const [day, month] = dayMonth.split('/');
    return new Date(`2027-${month}-${day}T${time.length === 5 ? `${time}:00` : time}.000+07:00`);
  };
  const decide = (
    role: TPartnerCodeChangeStepRole,
    remindersSent: number,
    lastRemindedAt: Date | null,
    now: Date,
  ) =>
    decideCodeChangeReminder({
      role,
      waitingSince: vn('05/01', '15:30'),
      remindersSent,
      lastRemindedAt,
      everyDays: 5,
      now,
    });

  it('reminds 5 days after the step came up, then 5 days after each reminder, with the days waited', () => {
    expect(decide(ChiefAccountant, 0, null, vn('09/01'))).toEqual({ kind: 'NONE' });
    expect(decide(ChiefAccountant, 0, null, vn('10/01'))).toEqual({
      kind: 'REMIND',
      seq: 1,
      waitedDays: 5,
    });
    const first = vn('10/01', '08:00:05');
    expect(decide(ChiefAccountant, 1, first, vn('14/01'))).toEqual({ kind: 'NONE' });
    expect(decide(ChiefAccountant, 1, first, vn('15/01'))).toEqual({
      kind: 'REMIND',
      seq: 2,
      waitedDays: 10,
    });
  });

  it('passes the chief accountant step on where a third reminder would be due', () => {
    const second = vn('15/01', '08:00:05');

    expect(decide(ChiefAccountant, 2, second, vn('19/01'))).toEqual({ kind: 'NONE' });
    expect(decide(ChiefAccountant, 2, second, vn('20/01'))).toEqual({ kind: 'PASS_ON' });
    expect(decide(Ceo, 2, second, vn('20/01'))).toEqual({ kind: 'REMIND', seq: 3, waitedDays: 15 });
  });

  it('sends one reminder for runs missed for days, and the next 5 days after it', () => {
    expect(decide(Ceo, 0, null, vn('17/01'))).toEqual({ kind: 'REMIND', seq: 1, waitedDays: 12 });
    expect(decide(Ceo, 1, vn('17/01'), vn('21/01'))).toEqual({ kind: 'NONE' });
    expect(decide(Ceo, 1, vn('17/01'), vn('22/01'))).toEqual({
      kind: 'REMIND',
      seq: 2,
      waitedDays: 17,
    });
  });
});

describe('findLastResortMarks (QT-32 e)', () => {
  const approvedByChief = facts({ decisions: [approval(ChiefAccountant, 'ktt-hl')] });

  it('marks the submitter approving their own request, and whoever approves both steps', () => {
    expect(findLastResortMarks(approvedByChief, 'ke-toan')).toEqual({ approvedOwnRequest: true });
    expect(findLastResortMarks(approvedByChief, 'ktt-hl')).toEqual({ approvedBothSteps: true });
  });

  it('leaves any other approval as it is', () => {
    expect(findLastResortMarks(facts(), 'ktt-hl')).toEqual({});
    expect(findLastResortMarks(approvedByChief, 'tgd-hl')).toEqual({});
  });
});

describe('areCodeChangeStepsDone', () => {
  it('is done once every step is approved or skipped (QT-24.3 c)', () => {
    const byCeo = facts({ submittedById: 'tgd-hl', submitterRoles: [Ceo] });
    const approvedByChiefAccountant = { decisions: [approval(ChiefAccountant, 'ktt-hl')] };

    expect(areCodeChangeStepsDone(resolveCodeChangeSteps(byCeo, FULL))).toBe(false);
    expect(
      areCodeChangeStepsDone(
        resolveCodeChangeSteps({ ...byCeo, ...approvedByChiefAccountant }, FULL),
      ),
    ).toBe(true);
    expect(
      areCodeChangeStepsDone(resolveCodeChangeSteps(facts(approvedByChiefAccountant), FULL)),
    ).toBe(false);
  });

  it('is never done by a rejection', () => {
    const steps = resolveCodeChangeSteps(
      facts({ isPending: false, decisions: [rejection(ChiefAccountant, 'ktt-hl')] }),
      FULL,
    );

    expect(areCodeChangeStepsDone(steps)).toBe(false);
  });
});

describe('findCodeChangeViewerRights', () => {
  const rightsOf = (
    viewerId: string,
    change: ICodeChangeFacts = facts(),
    isCompanyActive = true,
    who: ICodeChangeDeciders = FULL,
  ) =>
    findCodeChangeViewerRights(
      change,
      resolveCodeChangeSteps(change, who),
      viewerId,
      who,
      isCompanyActive,
    );
  /** Somebody who only looks. */
  const NONE = { canWithdraw: false, decidableRole: null, isKeptOffCeoStep: false };

  it('lets the holder of the waiting step decide it, and nobody else (UC 4.10 check 2)', () => {
    expect(rightsOf('ktt-hl')).toEqual({ ...NONE, decidableRole: ChiefAccountant });
    expect(rightsOf('tgd-hl')).toEqual(NONE);
    expect(rightsOf('ktt-md')).toEqual(NONE);
  });

  it('lets only the CEO of the company the request was sent at approve its CEO step (UC 4.10 check 1)', () => {
    const mindraRequest = facts({
      companyId: MINDRA,
      submittedById: 'ktt-hl',
      submitterRoles: [ChiefAccountant],
    });

    expect(rightsOf('gd-md', mindraRequest).decidableRole).toBe(Ceo);
    expect(rightsOf('tgd-hl', mindraRequest).decidableRole).toBeNull();
  });

  it('lets the submitter withdraw, and decide only once nobody else can (QT-24.3)', () => {
    const byChiefAccountantWhoIsCeo = facts({
      submittedById: 'ktt-hl',
      submitterRoles: [ChiefAccountant],
    });
    const holdsBoth = [holder('ktt-hl', ChiefAccountant), holder('ktt-hl', Ceo)];
    const otherCeo = deciders([...holdsBoth, holder('gd-md', Ceo, MINDRA)]);

    expect(rightsOf('ke-toan')).toEqual({ ...NONE, canWithdraw: true });
    expect(rightsOf('ktt-hl', byChiefAccountantWhoIsCeo, true, otherCeo)).toEqual({
      ...NONE,
      canWithdraw: true,
    });
    expect(rightsOf('ktt-hl', byChiefAccountantWhoIsCeo, true, deciders(holdsBoth))).toEqual({
      ...NONE,
      canWithdraw: true,
      decidableRole: Ceo,
    });
  });

  it('never lets the submitter decide the chief accountant step, the only holder or not (QT-24.2 e)', () => {
    const onlyTheSubmitter = deciders([holder('ke-toan', ChiefAccountant)]);
    const oneMore = deciders([
      holder('ke-toan', ChiefAccountant),
      holder('ktt-hl', ChiefAccountant),
    ]);

    expect(rightsOf('ke-toan', facts(), true, onlyTheSubmitter).decidableRole).toBeNull();
    expect(rightsOf('ke-toan', facts(), true, oneMore).decidableRole).toBeNull();
  });

  it('keeps whoever approved the chief accountant step off the CEO step while somebody else can decide it (UC 4.10 4d, 4g)', () => {
    const holdsBoth = [holder('ktt-hl', ChiefAccountant), holder('ktt-hl', Ceo)];
    const withAnother = deciders([...holdsBoth, holder('tgd-hl', Ceo)]);
    const change = facts({ decisions: [approval(ChiefAccountant, 'ktt-hl')] });

    expect(rightsOf('ktt-hl', change, true, withAnother)).toEqual({
      ...NONE,
      isKeptOffCeoStep: true,
    });
    expect(rightsOf('tgd-hl', change, true, withAnother)).toEqual({ ...NONE, decidableRole: Ceo });
    expect(rightsOf('ktt-hl', change, true, deciders(holdsBoth))).toEqual({
      ...NONE,
      decidableRole: Ceo,
    });
  });

  it('tells whoever approved the chief accountant step so when the CEO step went past them to another company (UC 4.10 4d)', () => {
    // Mindra has no CEO: the step is for Hoàn Long, whose one CEO approved the step before.
    const mindraRequest = facts({
      companyId: MINDRA,
      decisions: [approval(ChiefAccountant, 'ktt-md', MINDRA)],
    });
    const who: ICodeChangeDeciders = {
      holders: [
        holder('ktt-md', ChiefAccountant, MINDRA),
        holder('ktt-md', Ceo),
        holder('gd-c', Ceo, 'c'),
      ],
      fallbackCompanyIds: [HOAN_LONG, MINDRA, 'c'],
    };

    expect(rightsOf('ktt-md', mindraRequest, true, who).isKeptOffCeoStep).toBe(true);
    expect(rightsOf('gd-c', mindraRequest, true, who)).toEqual({ ...NONE, decidableRole: Ceo });
  });

  it('says nothing of it to an approver the CEO step was never for (UC 4.10 4d)', () => {
    const change = facts({ decisions: [approval(ChiefAccountant, 'ktt-hl')] });
    // Also CEO of Mindra, whose turn does not come: Hoàn Long has a CEO of its own.
    const alsoCeoElsewhere = deciders([
      holder('ktt-hl', ChiefAccountant),
      holder('ktt-hl', Ceo, MINDRA),
      holder('tgd-hl', Ceo),
    ]);

    expect(rightsOf('ktt-hl', change)).toEqual(NONE);
    expect(rightsOf('ktt-hl', change, true, alsoCeoElsewhere)).toEqual(NONE);
  });

  it('says nothing of it before the CEO step waits, nor once the company or the request is closed (UC 4.10 4d, 4f)', () => {
    const holdsBoth = deciders([
      holder('ktt-hl', ChiefAccountant),
      holder('ktt-hl', Ceo),
      holder('tgd-hl', Ceo),
    ]);
    const decisions = [approval(ChiefAccountant, 'ktt-hl')];

    expect(rightsOf('ktt-hl', facts(), true, holdsBoth).isKeptOffCeoStep).toBe(false);
    expect(rightsOf('ktt-hl', facts({ decisions }), false, holdsBoth)).toEqual(NONE);
    expect(
      rightsOf(
        'ktt-hl',
        facts({ isPending: false, decisions: [...decisions, approval(Ceo, 'tgd-hl')] }),
        true,
        holdsBoth,
      ),
    ).toEqual(NONE);
  });

  it('lets nobody do anything while the request company is inactive (QT-24.2 g)', () => {
    expect(rightsOf('ke-toan', facts(), false)).toEqual(NONE);
    expect(rightsOf('ktt-hl', facts(), false)).toEqual(NONE);
  });

  it('lets nobody do anything once the request is closed', () => {
    const closed = facts({ isPending: false });

    expect(rightsOf('ke-toan', closed)).toEqual(NONE);
    expect(rightsOf('ktt-hl', closed)).toEqual(NONE);
  });
});

describe('checkCodeChangeTurn (QT-24.2 b, e, QT-24.4 c)', () => {
  const told = (role: TPartnerCodeChangeStepRole, companyId = HOAN_LONG) => ({ role, companyId });
  const without = (...userIds: string[]): ICodeChangeDeciders =>
    deciders(FULL.holders.filter(({ userId }) => !userIds.includes(userId)));
  const check = (
    lastTold: ReturnType<typeof told> | null,
    change: ICodeChangeFacts,
    now: ICodeChangeDeciders = FULL,
  ) => checkCodeChangeTurn(lastTold, resolveCodeChangeSteps(change, now));

  it('finds nothing new while the step told last waits, or once nothing waits', () => {
    expect(check(told(ChiefAccountant), facts())).toBe('TOLD');
    expect(check(told(ChiefAccountant), facts({ isPending: false }))).toBe('TOLD');
  });

  it('finds the chief accountant step passed to the CEO when its only holder is locked', () => {
    expect(check(told(ChiefAccountant), facts(), without('ktt-hl'))).toBe('MOVED');
  });

  it('finds the CEO step moved to another company when its CEO left (UC 4.10 5c)', () => {
    const approved = facts({ decisions: [approval(ChiefAccountant, 'ktt-hl')] });

    expect(check(told(Ceo), approved)).toBe('TOLD');
    expect(check(told(Ceo), approved, without('tgd-hl'))).toBe('MOVED');
  });

  it('finds the CEO step moved to the submitter when the last other CEO left (UC 4.10 4g)', () => {
    const bySubmitterWhoIsCeo = facts({
      companyId: MINDRA,
      submittedById: 'tgd-hl',
      submitterRoles: [ChiefAccountant],
    });

    expect(check(told(Ceo, MINDRA), bySubmitterWhoIsCeo)).toBe('TOLD');
    expect(check(told(Ceo, MINDRA), bySubmitterWhoIsCeo, without('gd-md'))).toBe('MOVED');
  });

  it('finds the chief accountant step back once a holder is active again', () => {
    expect(check(told(Ceo), facts())).toBe('MOVED');
  });

  it('keeps without telling a step nobody was told of here, or one a decision brought up', () => {
    expect(check(null, facts())).toBe('KEEP');
    expect(
      check(told(ChiefAccountant), facts({ decisions: [approval(ChiefAccountant, 'ktt-hl')] })),
    ).toBe('KEEP');
    expect(check(told(ChiefAccountant), facts({ isChiefAccountantPassedOn: true }))).toBe('KEEP');
  });
});

describe('findWaitingSince (QT-24.4 d)', () => {
  const day = (n: number): Date => new Date(Date.UTC(2027, 0, 1 + n));
  const turn = (
    role: TPartnerCodeChangeStepRole,
    toldOn: number,
    companyId = HOAN_LONG,
  ): ICodeChangeTurn => ({ role, companyId, toldAt: day(toldOn) });

  it('counts from when the step came up', () => {
    expect(findWaitingSince([turn(ChiefAccountant, 0)], ChiefAccountant)).toEqual(day(0));
    expect(findWaitingSince([turn(ChiefAccountant, 0), turn(Ceo, 5)], Ceo)).toEqual(day(5));
  });

  it('keeps counting when the CEO step moves to another company', () => {
    const turns = [turn(ChiefAccountant, 0), turn(Ceo, 3, MINDRA), turn(Ceo, 8)];

    expect(findWaitingSince(turns, Ceo)).toEqual(day(3));
  });

  it('starts over when the step comes back after the other one waited', () => {
    const turns = [turn(ChiefAccountant, 0), turn(Ceo, 6), turn(ChiefAccountant, 9)];

    expect(findWaitingSince(turns, ChiefAccountant)).toEqual(day(9));
    expect(findWaitingSince(turns, Ceo)).toBeNull();
    expect(findWaitingSince([], ChiefAccountant)).toBeNull();
  });
});
