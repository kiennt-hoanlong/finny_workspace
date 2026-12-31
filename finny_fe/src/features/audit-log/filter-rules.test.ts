import { EAuditLogSort, EAuditLogSortDirection, EAuditModule } from '@finny/shared';
import { describe, expect, it } from 'vitest';

import { checkDays, getDefaultRange, readSeqText, toAuditLogQuery } from './filter-rules';

import type { IAuditLogFilter } from './filter-rules';

const TODAY = '2027-01-12';
const FILTER: IAuditLogFilter = {
  page: 1,
  from: null,
  to: null,
  companyId: null,
  actorId: null,
  module: null,
  action: null,
  objectType: null,
  traceId: null,
  subject: null,
  seq: null,
  source: null,
  sort: EAuditLogSort.OccurredAt,
  direction: EAuditLogSortDirection.Desc,
};

describe('getDefaultRange (FIN-21 UC-02 step 1)', () => {
  it('covers the seven days that end today', () => {
    expect(getDefaultRange(TODAY)).toEqual({ from: '2027-01-06', to: '2027-01-12' });
  });

  it('goes back over the start of a month and of a year', () => {
    expect(getDefaultRange('2027-01-03')).toEqual({ from: '2026-12-28', to: '2027-01-03' });
  });
});

describe('readSeqText (filter 9)', () => {
  it('reads an empty box as no line number', () => {
    expect(readSeqText('')).toEqual({ seq: null, isInvalid: false });
    expect(readSeqText('   ')).toEqual({ seq: null, isInvalid: false });
  });

  it('reads 00012 as 12', () => {
    expect(readSeqText('00012')).toEqual({ seq: '12', isInvalid: false });
    expect(readSeqText('10245')).toEqual({ seq: '10245', isInvalid: false });
  });

  it.each(['0', '000', '12a45', '-1', '1.5', '9'.repeat(19)])('refuses "%s"', (text) => {
    expect(readSeqText(text)).toEqual({ seq: null, isInvalid: true });
  });
});

describe('checkDays (E2, E3)', () => {
  const WEEK = { from: '2027-01-06', to: '2027-01-12' };

  it('finds nothing wrong with a range, a single day included', () => {
    expect(checkDays(WEEK, false)).toEqual({ from: null, to: null, isBackwards: false });
    expect(checkDays({ from: TODAY, to: TODAY }, false).isBackwards).toBe(false);
  });

  it('says which box is empty', () => {
    expect(checkDays({ ...WEEK, from: null }, false).from).toBe('required');
    expect(checkDays({ ...WEEK, to: '' }, false).to).toBe('required');
  });

  it('says which box holds a text that is no day', () => {
    expect(checkDays({ ...WEEK, from: '31/02/2027' }, false).from).toBe('invalid');
  });

  it('says when the range runs backwards', () => {
    expect(checkDays({ from: '2027-01-13', to: '2027-01-12' }, false).isBackwards).toBe(true);
  });

  it('says nothing while a line number is given', () => {
    expect(checkDays({ from: null, to: '31/02/2027' }, true)).toEqual({
      from: null,
      to: null,
      isBackwards: false,
    });
  });
});

describe('toAuditLogQuery', () => {
  it('asks for the last seven days, newest first, when nothing is chosen', () => {
    expect(toAuditLogQuery(FILTER, TODAY)).toEqual({
      page: 1,
      limit: 50,
      from: '2027-01-06',
      to: '2027-01-12',
      sort: 'occurredAt',
      direction: 'desc',
    });
  });

  it('sends what is chosen, typed texts trimmed and empty ones left out', () => {
    const query = toAuditLogQuery(
      { ...FILTER, module: EAuditModule.Fin13, subject: '  DT00125 ', traceId: '   ', page: 2 },
      TODAY,
    );

    expect(query).toMatchObject({ module: 'FIN-13', subject: 'DT00125', page: 2 });
    expect(query.traceId).toBeUndefined();
  });

  it('sends the line number alone, with the order, when there is one', () => {
    expect(toAuditLogQuery({ ...FILTER, seq: '10245', module: EAuditModule.Fin13 }, TODAY)).toEqual(
      { page: 1, limit: 50, seq: '10245', sort: 'occurredAt', direction: 'desc' },
    );
  });
});
