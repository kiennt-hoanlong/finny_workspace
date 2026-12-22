import { ENumberingPart } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { describeNumberingPattern } from './voucher-type-view';

import type { EAuditModule } from '@finny/shared';

import type { IPatternWords } from './voucher-type-view';

/** The keys of the separators of QT-71 a, by character. */
const SEPARATOR_KEYS: Readonly<Record<string, string>> = {
  '-': 'dash',
  '/': 'slash',
  '.': 'dot',
  _: 'underscore',
  ' ': 'space',
};

/** A pattern read out in words, as the list shows it (Figma 753:28606). */
export const usePatternDescription = (): ((pattern: string) => string) => {
  const { t } = useTranslation('voucherType');
  const words: IPatternWords = {
    parts: {
      [ENumberingPart.Prefix]: t(`pattern.${ENumberingPart.Prefix}`),
      [ENumberingPart.Year]: t(`pattern.${ENumberingPart.Year}`),
      [ENumberingPart.ShortYear]: t(`pattern.${ENumberingPart.ShortYear}`),
      [ENumberingPart.Month]: t(`pattern.${ENumberingPart.Month}`),
      [ENumberingPart.Sequence]: t(`pattern.${ENumberingPart.Sequence}`),
    },
    separators: Object.fromEntries(
      Object.entries(SEPARATOR_KEYS).map(([text, key]) => [text, t(`pattern.separator.${key}`)]),
    ),
  };
  return (pattern) => describeNumberingPattern(pattern, words);
};

/** "FIN-13 Bút toán và sổ cái": a module of the FIN-01 catalogue by code and name. */
export const useModuleLabel = (): ((module: EAuditModule) => string) => {
  const { t } = useTranslation('voucherType');
  const { t: tRole } = useTranslation('role');
  return (module) => t('module', { code: module, name: tRole(`module.${module}`) });
};
