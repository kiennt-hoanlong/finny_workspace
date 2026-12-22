import { useState } from 'react';

import {
  ENumberingIssue,
  ENumberingPart,
  NUMBERING_SEPARATORS,
  parseNumberingPattern,
} from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Button, cn, FieldError, IconButton, XIcon } from '@mindra-ui';

import {
  appendNumberingPieces,
  findRepeatedPart,
  getNumberingIssueKey,
  getPatternParts,
  getSeparatorName,
} from '../numbering-view';
import styles from './numbering-rule.module.css';

import type { TNumberingPiece } from '@finny/shared';
import type { KeyboardEvent } from 'react';

interface INumberingPatternEditorProps {
  /** The id of the typing box, for the label of the field. */
  id: string;
  /** The pattern in tokens: `{PREFIX}-{YYYY}-{SEQ}`. */
  value: string;
  onChange: (pattern: string) => void;
  isInvalid?: boolean;
  disabled?: boolean;
}

const PARTS = Object.values(ENumberingPart);

const isSeparator = (text: string): boolean =>
  (NUMBERING_SEPARATORS as readonly string[]).includes(text);

/** A key per piece: a part appears once, a separator by how many came before it. */
const keyPieces = (pieces: readonly TNumberingPiece[]) =>
  pieces.map((piece, position) => ({
    piece,
    position,
    key:
      piece.kind === 'part'
        ? piece.part
        : `separator-${String(pieces.slice(0, position).filter((p) => p.kind === 'separator').length)}`,
  }));

/**
 * The "Mẫu số" field of 4.17 bước 4 (QT-71): one chip per piece with an x, Backspace removes the
 * last one; a button inserts each part, dimmed once the pattern holds it; separators go in as many
 * times as wanted. A pattern typed in tokens is checked as it goes in: a part twice is refused at
 * once with 5h.
 */
export const NumberingPatternEditor = ({
  id,
  value,
  onChange,
  isInvalid = false,
  disabled = false,
}: INumberingPatternEditorProps) => {
  const { t } = useTranslation('numberingRule');
  const [typed, setTyped] = useState('');
  const [repeated, setRepeated] = useState<ENumberingPart | null>(null);
  const pieces = parseNumberingPattern(value) ?? [];
  const parts = getPatternParts(pieces);
  const errorId = `${id}-repeated`;

  const insert = (added: TNumberingPiece[]): boolean => {
    const part = findRepeatedPart(pieces, added);
    setRepeated(part ?? null);
    if (part === undefined) onChange(appendNumberingPieces(value, added));
    return part === undefined;
  };
  const remove = (index: number): void => {
    setRepeated(null);
    onChange(
      appendNumberingPieces(
        '',
        pieces.filter((_, position) => position !== index),
      ),
    );
  };
  const handleTyped = (text: string): void => {
    if (isSeparator(text)) {
      insert([{ kind: 'separator', text }]);
      return;
    }
    setTyped(text);
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'Backspace' && typed === '' && pieces.length > 0) {
      event.preventDefault();
      remove(pieces.length - 1);
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      const added = parseNumberingPattern(typed);
      if (added && insert(added)) setTyped('');
    }
  };
  const describePiece = (piece: TNumberingPiece): string =>
    piece.kind === 'part'
      ? t(`piece.${piece.part}`)
      : t(`separator.${getSeparatorName(piece.text)}`);

  return (
    <div className={styles.patternEditor}>
      <div className={cn(styles.patternBox, isInvalid && styles.patternBoxInvalid)}>
        {keyPieces(pieces).map(({ piece, position, key }) => (
          <span key={key} className={cn(styles.chip, 'mindra-text-sm-regular')}>
            {piece.kind === 'part'
              ? t(`piece.${piece.part}`)
              : t(`separatorMark.${getSeparatorName(piece.text)}`)}
            <IconButton
              aria-label={t('editor.remove', { name: describePiece(piece) })}
              disabled={disabled}
              onClick={() => remove(position)}
              size="sm"
              variant="ghost"
            >
              <XIcon />
            </IconButton>
          </span>
        ))}
        <input
          aria-describedby={repeated ? errorId : undefined}
          aria-invalid={isInvalid || repeated !== null || undefined}
          className={styles.patternInput}
          disabled={disabled}
          id={id}
          onChange={(event) => handleTyped(event.target.value)}
          onKeyDown={handleKeyDown}
          value={typed}
        />
      </div>
      <div className={styles.insertButtons}>
        {PARTS.map((part) => (
          <Button
            key={part}
            disabled={disabled || parts.includes(part)}
            onClick={() => insert([{ kind: 'part', part }])}
            size="sm"
            type="button"
            variant="outline"
          >
            {t(`piece.${part}`)}
          </Button>
        ))}
        {NUMBERING_SEPARATORS.map((text) => (
          <Button
            key={text}
            aria-label={t('editor.insert', { name: t(`separator.${getSeparatorName(text)}`) })}
            disabled={disabled}
            onClick={() => insert([{ kind: 'separator', text }])}
            size="sm"
            type="button"
            variant="outline"
          >
            {t(`separatorMark.${getSeparatorName(text)}`)}
          </Button>
        ))}
      </div>
      {repeated ? (
        <FieldError id={errorId}>
          {t(getNumberingIssueKey({ issue: ENumberingIssue.PartRepeated, part: repeated }))}
        </FieldError>
      ) : null}
    </div>
  );
};
