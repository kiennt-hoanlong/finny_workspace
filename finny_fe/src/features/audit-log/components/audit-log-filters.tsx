import { useState } from 'react';

import {
  AUDIT_SEQ_MAX_DIGITS,
  AUDIT_SHARED_COMPANY,
  AUDIT_SUBJECT_SEARCH_MAX_LENGTH,
  AUDIT_SYSTEM_ACTOR,
  AUDIT_TRACE_ID_MAX_LENGTH,
  EAuditAction,
  EAuditModule,
  EAuditSource,
} from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { DATE_INVALID_KEY, useKeptRead } from '@/lib';
import { Button, cn, DayFilterBox, FieldError, readIsoDate } from '@mindra-ui';

import { useAuditLogFilterOptionsQuery, useAuditLogParams } from '../hooks';
import { auditLogSearchParams, hasMoreFilters } from '../search-params';
import { useAuditLabels } from '../use-audit-labels';
import styles from './audit-log.module.css';
import { FilterSelect, TypedFilterBox } from './filter-boxes';

import type { IAuditLogDrafts } from '../use-audit-log-drafts';

/** The filters behind "Bộ lọc khác" (Figma 1777:66966): 5, 6, 7, 8, 9 and 10 of the table. */
const MORE_FILTER_COUNT = 6;
const DAY_BOXES = ['from', 'to'] as const;
const onlyDigits = (text: string): string => text.replace(/\D/g, '');

/**
 * The actions of "Danh sách thao tác được ghi nhật ký" (BA, issue #133). "Bỏ ghi sổ" is not in
 * it: no line is written with it.
 */
const FILTER_ACTIONS = Object.values(EAuditAction).filter(
  (action) => action !== EAuditAction.Unpost,
);

/**
 * The ten filters of the table "Điều kiện lọc nhật ký" (UC-02 steps 3 and 4), in its order: a
 * choice filters at once, a typed box on Enter or when it is left. What cannot be asked is said
 * under its box and leaves the list as it was (E2, E3).
 */
export const AuditLogFilters = ({ drafts }: { drafts: IAuditLogDrafts }) => {
  const { t } = useTranslation(['auditLog', 'common']);
  const [params, setParams] = useAuditLogParams();
  const hasMore = hasMoreFilters(params);
  const [isMoreOpen, setIsMoreOpen] = useState(hasMore);
  // A filter of the panel that is set opens it, however the address came to hold it.
  if (hasMore && !isMoreOpen) setIsMoreOpen(true);
  const { data: options, failure, retry } = useKeptRead(useAuditLogFilterOptionsQuery());
  const { actionName, moduleName, objectTypeName, sourceName } = useAuditLabels();
  const { days, daysCheck } = drafts;

  /** A choice or a typed text: the list starts again at its first page, with no line open. */
  const filterBy = (filter: Partial<typeof params>): void => {
    void setParams({ ...filter, page: null, line: null });
  };
  const namesOf = (codes: readonly string[], nameOf: (code: string) => string) =>
    codes.map((value) => ({ value, label: nameOf(value) }));
  const companies = [
    ...(options?.companies ?? []).map(({ id, name }) => ({ value: id, label: name })),
    { value: AUDIT_SHARED_COMPANY, label: t('shared') },
  ];
  const actors = [
    { value: AUDIT_SYSTEM_ACTOR, label: t('common:history.system') },
    ...(options?.actors ?? []).map(({ id, name, isLocked }) => ({
      value: id,
      label: isLocked ? t('filter.locked', { name }) : name,
    })),
  ];

  return (
    <div className={styles.filters}>
      <div className={styles.filterRow}>
        {DAY_BOXES.map((box) => (
          <div key={box} className={styles.filter}>
            <DayFilterBox
              invalidText={(field) => t(DATE_INVALID_KEY, { field })}
              label={t(`filter.${box}`)}
              max={box === 'from' ? (readIsoDate(days.to) ?? undefined) : undefined}
              min={box === 'to' ? (readIsoDate(days.from) ?? undefined) : undefined}
              pickerLabel={t('filter.pickDate')}
              filter={{
                box: { value: days[box], onValueChange: (value) => drafts.giveDay(box, value) },
                hasDraft: daysCheck[box] === 'invalid',
              }}
            />
            {daysCheck[box] === 'required' ? (
              <FieldError>{t('error.required', { field: t(`filter.${box}`) })}</FieldError>
            ) : null}
          </div>
        ))}
        <FilterSelect
          choices={companies}
          label={t('filter.company')}
          onChange={(companyId) => filterBy({ companyId })}
          value={params.companyId}
        />
        <FilterSelect
          choices={actors}
          label={t('filter.actor')}
          onChange={(actorId) => filterBy({ actorId })}
          value={params.actorId}
        />
        <FilterSelect
          choices={namesOf(Object.values(EAuditModule), moduleName)}
          label={t('filter.module')}
          onChange={(value) => filterBy({ module: auditLogSearchParams.module.parse(value ?? '') })}
          value={params.module}
        />
        <div className={styles.filterActions}>
          <Button
            aria-expanded={isMoreOpen}
            onClick={() => setIsMoreOpen(!isMoreOpen)}
            variant="outline"
          >
            {t('filter.more', { count: MORE_FILTER_COUNT })}
          </Button>
          <Button onClick={drafts.clear} variant="ghost">
            {t('filter.clear')}
          </Button>
        </div>
      </div>
      {daysCheck.isBackwards ? <FieldError>{t('common:history.daysOrder')}</FieldError> : null}
      {isMoreOpen ? (
        <div className={styles.filterRow}>
          <FilterSelect
            choices={namesOf(FILTER_ACTIONS, actionName)}
            label={t('filter.action')}
            value={params.action}
            onChange={(value) =>
              filterBy({ action: auditLogSearchParams.action.parse(value ?? '') })
            }
          />
          <FilterSelect
            choices={namesOf(options?.objectTypes ?? [], objectTypeName)}
            label={t('filter.objectType')}
            value={params.objectType}
            onChange={(value) =>
              filterBy({ objectType: auditLogSearchParams.objectType.parse(value ?? '') })
            }
          />
          <TypedFilterBox
            label={t('filter.traceId')}
            maxLength={AUDIT_TRACE_ID_MAX_LENGTH}
            onCommit={(text) => filterBy({ traceId: text.trim() || null })}
            value={params.traceId ?? ''}
          />
          <TypedFilterBox
            label={t('filter.subject')}
            maxLength={AUDIT_SUBJECT_SEARCH_MAX_LENGTH}
            onCommit={(text) => filterBy({ subject: text.trim() || null })}
            value={params.subject ?? ''}
          />
          <TypedFilterBox
            clean={onlyDigits}
            errorText={drafts.isSeqInvalid ? t('error.seqInvalid') : undefined}
            inputMode="numeric"
            label={t('filter.seq')}
            maxLength={AUDIT_SEQ_MAX_DIGITS}
            onCommit={drafts.giveSeq}
            value={params.seq ?? ''}
          />
          <FilterSelect
            choices={namesOf(Object.values(EAuditSource), sourceName)}
            label={t('filter.source')}
            value={params.source}
            onChange={(value) =>
              filterBy({ source: auditLogSearchParams.source.parse(value ?? '') })
            }
          />
        </div>
      ) : null}
      {failure ? (
        <p className={cn(styles.muted, 'mindra-text-sm-regular')} role="alert">
          {t('filter.optionsFailed')}{' '}
          <Button onClick={retry} variant="link">
            {t('filter.reload')}
          </Button>
        </p>
      ) : null}
      <p className={cn(styles.hint, 'mindra-text-sm-regular')}>{t('hint')}</p>
    </div>
  );
};
