import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { Badge, cn } from '@mindra-ui';

import { composeSampleNumber, isWayChosen } from '../numbering-view';
import styles from './numbering-rule.module.css';

import type { INumberingDraft, INumberingWay, TNumberingYear } from '../numbering-view';

interface INumberingWayOptionsProps {
  ways: INumberingWay[];
  draft: INumberingDraft;
  today: string;
  /** `undefined` until they are read: the ways show no sample number then. */
  years: readonly TNumberingYear[] | undefined;
  /** The form was filled from "Số chứng từ gần nhất" (Figma 681:60726). */
  isFromLatest: boolean;
  onChoose: (way: INumberingWay) => void;
}

/**
 * "Cách đánh số" (4.17 bước 2, Bảng 4.17b): one card per way with its sample number at the
 * effective date; the way the form holds is marked, with the number it starts at.
 */
export const NumberingWayOptions = ({
  ways,
  draft,
  today,
  years,
  isFromLatest,
  onChoose,
}: INumberingWayOptionsProps) => {
  const { t } = useTranslation('numberingRule');
  const name = useId();

  return (
    <fieldset className={styles.ways}>
      <legend className={cn(styles.waysLegend, 'mindra-text-sm-medium')}>{t('field.ways')}</legend>
      {ways.map((way) => {
        const isChosen = isWayChosen(way, draft);
        const sample =
          years &&
          composeSampleNumber(
            {
              ...draft,
              ...way.format,
              resetCycle: way.resetCycle,
              startNumber: isChosen ? draft.startNumber : 1,
            },
            today,
            years,
          );
        const label = t(`way.${way.resetCycle}`);
        return (
          <label key={way.resetCycle} className={styles.way}>
            <input
              checked={isChosen}
              className={styles.wayRadio}
              name={name}
              onChange={() => onChoose(way)}
              type="radio"
            />
            <span className={styles.wayText}>
              <span className="mindra-text-sm-medium">
                {way.isDefault ? t('way.default', { name: label }) : label}
              </span>
              {sample ? (
                <span className={cn(styles.waySample, 'mindra-text-xs-regular')}>
                  {isChosen && isFromLatest ? t('way.fromLatest', { sample }) : sample}
                </span>
              ) : null}
            </span>
            {isChosen ? <Badge variant="default">{t('way.chosen')}</Badge> : null}
          </label>
        );
      })}
    </fieldset>
  );
};
