import { ERegulationTopic } from '@finny/shared';
import { parseAsBoolean, parseAsString, parseAsStringLiteral } from 'nuqs';

import { POLICY_TAB_PARAM } from '@/constants';

import { EPolicyTab, SELECTED_REGULATION_PARAM } from './config';

import type { IRegulationQuery } from '@finny/shared';

export const REGULATION_TOPIC_ALL = 'all';

const TOPIC_FILTERS = [REGULATION_TOPIC_ALL, ...Object.values(ERegulationTopic)] as const;

/** The tab, the year shown, the filters of the regulations and the row marked after a save. */
export const accountingPolicySearchParams = {
  [POLICY_TAB_PARAM]: parseAsStringLiteral(Object.values(EPolicyTab)).withDefault(
    EPolicyTab.Regulations,
  ),
  year: parseAsString,
  topic: parseAsStringLiteral(TOPIC_FILTERS).withDefault(REGULATION_TOPIC_ALL),
  missingFile: parseAsBoolean.withDefault(false),
  [SELECTED_REGULATION_PARAM]: parseAsString,
};

export const toRegulationQuery = (params: {
  topic: (typeof TOPIC_FILTERS)[number];
  missingFile: boolean;
}): IRegulationQuery => ({
  ...(params.topic !== REGULATION_TOPIC_ALL && { topic: params.topic }),
  ...(params.missingFile && { isMissingFile: true }),
});
