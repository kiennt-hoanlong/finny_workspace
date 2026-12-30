import { ADMIN_LIST_PAGE_SIZE } from '@finny/shared';

import {
  hoanLongFixture,
  mindraFixture,
  partnerCodeChangeAtChiefAccountantFixture,
  pendingApprovalFixture,
} from '@/test-utils';

import { EPendingApprovalKind } from './config';
import {
  filterPendingApprovals,
  getApprovalCompanies,
  getApprovalPage,
  mergePendingApprovals,
} from './pending-approval-view';

import type { IPartnerCodeChange, IPendingApprovalRow, IWorkingCompany } from '@finny/shared';

import type { TPendingApprovalKind } from './config';

const makePayroll = (overrides: Partial<IPendingApprovalRow> = {}): IPendingApprovalRow => ({
  ...pendingApprovalFixture,
  company: { id: mindraFixture.id, code: 'MDR', name: mindraFixture.name, isActive: true },
  ...overrides,
});

const makeCodeChange = (overrides: Partial<IPartnerCodeChange> = {}): IPartnerCodeChange => ({
  ...partnerCodeChangeAtChiefAccountantFixture,
  ...overrides,
});

/** The merged rows, with no company list unless the test gives one. */
const merge = (
  payroll: IPendingApprovalRow[],
  codeChanges: IPartnerCodeChange[],
  companies: IWorkingCompany[] = [],
) => mergePendingApprovals({ payroll, codeChanges, companies });

const hour = (day: number, hours: number): string =>
  new Date(Date.UTC(2027, 0, day, hours)).toISOString();

describe('mergePendingApprovals', () => {
  it('puts the oldest first, the two kinds interleaved (H03)', () => {
    const rows = merge(
      [
        makePayroll({ id: 'pay-1', submittedAt: hour(5, 1) }),
        makePayroll({ id: 'pay-2', submittedAt: hour(7, 1) }),
      ],
      [
        makeCodeChange({ id: 'code-1', submittedAt: hour(6, 1) }),
        makeCodeChange({ id: 'code-2', submittedAt: hour(8, 1) }),
      ],
    );

    expect(rows.map(({ id }) => id)).toEqual(['pay-1', 'code-1', 'pay-2', 'code-2']);
  });

  it('compares moments, not their text', () => {
    const rows = merge(
      [makePayroll({ id: 'later', submittedAt: '2027-01-05T03:00:00.000Z' })],
      [makeCodeChange({ id: 'earlier', submittedAt: '2027-01-05T09:00:00.000+07:00' })],
    );

    expect(rows.map(({ id }) => id)).toEqual(['earlier', 'later']);
  });

  it('keeps one order for requests sent at the same moment, however they were read (E05)', () => {
    const at = { submittedAt: hour(5, 1) };
    const payroll = [makePayroll({ id: 'b', ...at }), makePayroll({ id: 'a', ...at })];
    const codeChanges = [makeCodeChange({ id: 'd', ...at }), makeCodeChange({ id: 'c', ...at })];

    const orders = [
      merge(payroll, codeChanges),
      merge(payroll.toReversed(), codeChanges),
      merge(payroll, codeChanges.toReversed()),
    ].map((rows) => rows.map(({ id }) => id));

    expect(orders).toEqual([
      ['a', 'b', 'c', 'd'],
      ['a', 'b', 'c', 'd'],
      ['a', 'b', 'c', 'd'],
    ]);
  });

  it('names a company the same way on both kinds, by its short name (E12)', () => {
    const company = { ...hoanLongFixture, name: 'Công ty CP Hoàn Long', shortName: 'Hoàn Long' };
    const rows = merge(
      [
        makePayroll({
          company: { id: company.id, code: 'HL', name: 'Hoàn Long', isActive: true },
        }),
      ],
      [
        makeCodeChange({
          company: { id: company.id, code: 'HL', name: 'Công ty CP Hoàn Long', isActive: true },
        }),
      ],
      [company],
    );

    expect(rows.map((row) => row.company.name)).toEqual(['Hoàn Long', 'Hoàn Long']);
    expect(getApprovalCompanies(rows)).toEqual([
      { id: company.id, name: 'Hoàn Long', isActive: true },
    ]);
  });

  it('keeps the name the API gives for a company outside the list of the header', () => {
    const [row] = merge([makePayroll()], [], [hoanLongFixture]);

    expect(row?.company).toEqual({ id: mindraFixture.id, name: 'Mindra', isActive: true });
  });

  it('keeps whether the company of each request is active, named by the header or not (TASK-1334 E17)', () => {
    const stopped = { id: mindraFixture.id, code: 'MDR', name: 'Mindra', isActive: false };
    const active = { id: hoanLongFixture.id, code: 'HL', name: 'Hoàn Long', isActive: true };
    const payroll = [
      makePayroll({ id: 'p-mdr', submittedAt: hour(5, 1), company: stopped }),
      makePayroll({ id: 'p-hl', submittedAt: hour(5, 3), company: active }),
    ];
    const codeChanges = [
      makeCodeChange({ id: 'c-mdr', submittedAt: hour(5, 2), company: stopped }),
      makeCodeChange({ id: 'c-hl', submittedAt: hour(5, 4), company: active }),
    ];

    // The list of the header was read before Mindra stopped: the request says how it stands.
    const lists = [[], [hoanLongFixture, mindraFixture]].map((companies) =>
      merge(payroll, codeChanges, companies).map(({ id, company }) => [id, company.isActive]),
    );

    const expected = [
      ['p-mdr', false],
      ['c-mdr', false],
      ['p-hl', true],
      ['c-hl', true],
    ];
    expect(lists).toEqual([expected, expected]);
  });
});

describe('filterPendingApprovals', () => {
  const rows = merge([makePayroll({ id: 'pay-mdr' })], [makeCodeChange({ id: 'code-hl' })]);
  const shown = (kind: TPendingApprovalKind | null, companyId: string | null) =>
    filterPendingApprovals(rows, { kind, companyId, isMissingFile: false }).map(({ id }) => id);

  it('keeps every row without a filter', () => {
    expect(shown(null, null)).toEqual(['pay-mdr', 'code-hl']);
  });

  it('narrows by kind and by company together', () => {
    expect(shown(EPendingApprovalKind.PartnerCode, null)).toEqual(['code-hl']);
    expect(shown(null, mindraFixture.id)).toEqual(['pay-mdr']);
    expect(shown(EPendingApprovalKind.PartnerCode, mindraFixture.id)).toEqual([]);
  });

  it('keeps only the payroll requests without a document under "Thiếu tệp" (TASK-1489, H134)', () => {
    const marked = merge(
      [makePayroll({ id: 'pay-1', isMissingFile: true }), makePayroll({ id: 'pay-2' })],
      [makeCodeChange()],
    );
    const filter = { kind: null, companyId: null, isMissingFile: true };

    expect(filterPendingApprovals(marked, filter).map(({ id }) => id)).toEqual(['pay-1']);
  });
});

describe('getApprovalPage', () => {
  /** `count` requests, a minute apart, of the two kinds in turn. */
  const makeRows = (count: number) => {
    const minutes = Array.from({ length: count }, (_, index) => index);
    const at = (minute: number) => new Date(Date.UTC(2027, 0, 5, 0, minute)).toISOString();
    return merge(
      minutes
        .filter((minute) => minute % 2 === 0)
        .map((minute) => makePayroll({ id: `r-${minute}`, submittedAt: at(minute) })),
      minutes
        .filter((minute) => minute % 2 === 1)
        .map((minute) => makeCodeChange({ id: `r-${minute}`, submittedAt: at(minute) })),
    );
  };

  it('holds 50 requests of the two kinds on one page (E06)', () => {
    expect(getApprovalPage(makeRows(50), 1).items).toHaveLength(ADMIN_LIST_PAGE_SIZE);
  });

  it('keeps the 50 oldest on page 1 and the newest on page 2 (E07)', () => {
    const rows = makeRows(51);

    expect(getApprovalPage(rows, 1).items.map(({ id }) => id)).toEqual(
      rows.slice(0, 50).map(({ id }) => id),
    );
    expect(getApprovalPage(rows, 2).items.map(({ id }) => id)).toEqual(['r-50']);
  });

  it.each([
    [0, 1],
    [-3, 1],
    [9, 2],
  ])('takes page %i of an address for page %i, one there is', (asked, page) => {
    expect(getApprovalPage(makeRows(51), asked).page).toBe(page);
  });

  it('is at page 1 when nothing is left', () => {
    expect(getApprovalPage([], 2)).toEqual({ page: 1, items: [] });
  });
});
