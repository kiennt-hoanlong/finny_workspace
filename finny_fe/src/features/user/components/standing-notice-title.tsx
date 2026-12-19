import { Fragment } from 'react';

import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { useSessionQuery } from '@/features/auth';
import { composeCashSourcePath } from '@/features/cash-source';
import { getCompanyPath } from '@/features/company';
import { getDepartmentPath } from '@/features/department';

import styles from './user.module.css';

import type { IUserStanding } from '@finny/shared';
import type { ReactNode } from 'react';

/** Stands for a value in a translated sentence, to be replaced by a link. */
const SLOT_MARK = '\u{E000}';
const slot = (name: string): string => `${SLOT_MARK}${name}${SLOT_MARK}`;
const SLOT_PATTERN = new RegExp(`${SLOT_MARK}(\\w+)${SLOT_MARK}`, 'u');

/**
 * `text` with each slot replaced by its node. Splitting on the pattern puts the slot names at
 * the odd places; the text between two slots is kept as it is.
 */
const fillSlots = (text: string, nodes: Record<string, ReactNode>): ReactNode =>
  text
    .split(SLOT_PATTERN)
    .map((part, place) => ({ part, isSlot: place % 2 === 1 }))
    .filter(({ part }) => part !== '')
    .map(({ part, isSlot }) => (
      <Fragment key={`${isSlot ? 'slot' : 'text'}:${part}`}>{isSlot ? nodes[part] : part}</Fragment>
    ));

const StandingItem = ({ standing }: { standing: IUserStanding }) => {
  const { t } = useTranslation('user');
  const workingCompanyId = useSessionQuery().data?.activeCompany?.id;
  const { kind, companyId, companyName, departmentId, departmentName } = standing;
  const isWorkingCompany = companyId === workingCompanyId;
  // The Departments page shows the working company only: another company's row cannot be selected.
  const department =
    departmentId !== null && isWorkingCompany ? (
      <Link className={styles.inlineLink} to={getDepartmentPath(departmentId)}>
        {departmentName}
      </Link>
    ) : (
      departmentName
    );
  // The cash sources page, too, shows the working company only (FIN-02 UC 4.16 bước 1).
  const source =
    standing.cashSourceId !== null && isWorkingCompany ? (
      <Link className={styles.inlineLink} to={composeCashSourcePath(standing.cashSourceId)}>
        {standing.cashSourceLabel}
      </Link>
    ) : (
      standing.cashSourceLabel
    );
  const text = t(`lock.standing.${kind}.item`, {
    company: slot('company'),
    department: slot('department'),
    source: slot('source'),
  });

  return fillSlots(text, {
    company: (
      <Link className={styles.inlineLink} to={getCompanyPath(companyId)}>
        {companyName}
      </Link>
    ),
    department,
    source,
  });
};

const LIST_SEPARATOR = ', ';

/**
 * The sentence of UC 4.5, 5a for the records of one kind, each company linked to its page and
 * each department of the working company to its row on the department page (plan step 18).
 */
export const StandingNoticeTitle = ({ standings }: { standings: IUserStanding[] }) => {
  const { t } = useTranslation('user');
  const kind = standings[0]?.kind;
  if (!kind) return null;
  const items = standings.map((standing, place) => (
    <Fragment
      key={`${standing.companyId}:${standing.departmentId ?? ''}:${standing.cashSourceId ?? ''}`}
    >
      {place > 0 ? LIST_SEPARATOR : null}
      <StandingItem standing={standing} />
    </Fragment>
  ));

  return fillSlots(t(`lock.standing.${kind}.sentence`, { items: slot('items') }), { items });
};
