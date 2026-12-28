import { ENumberingIssue, ENumberingPart, NUMBERING_SEPARATORS } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Button, cn, FieldError, IconButton, XIcon } from '@mindra-ui';

import { getNumberingIssueKey, getPatternParts, getSeparatorName } from '../numbering-view';
import { usePatternTyping } from '../use-pattern-typing';
import styles from './numbering-rule.module.css';

import type { TNumberingPiece } from '@finny/shared';
import type { ChangeEvent, KeyboardEvent } from 'react';

interface INumberingPatternEditorProps {
  /** The id of the typing box, for the label of the field. */
  id: string;
  /** The pattern in tokens: `{PREFIX}-{YYYY}-{SEQ}`. */
  value: string;
  onChange: (pattern: string) => void;
  /** The text in the box no pattern can be read from, else '': the form refuses "Lưu" with it. */
  unread: string;
  onUnreadChange: (text: string) => void;
  isInvalid?: boolean;
  disabled?: boolean;
}

/** Text put in whole: a paste, or a selection dragged into the box. */
const PASTES = ['insertFromPaste', 'insertFromDrop'];

const PARTS = Object.values(ENumberingPart);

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
 * times as wanted. A pattern may also be typed or pasted, in tokens or as a number written out
 * ("PC-2027-00001"): a part twice is refused at once with 5h.
 */
export const NumberingPatternEditor = ({
  id,
  value,
  onChange,
  unread,
  onUnreadChange,
  isInvalid = false,
  disabled = false,
}: INumberingPatternEditorProps) => {
  const { t } = useTranslation('numberingRule');
  const typing = usePatternTyping({ value, onChange, unread, onUnreadChange });
  const { pieces, repeated } = typing;
  const parts = getPatternParts(typing.allPieces);
  const errorId = `${id}-repeated`;

  const handleChange = (event: ChangeEvent<HTMLInputElement>): void => {
    const { nativeEvent } = event;
    const isPasted = nativeEvent instanceof InputEvent && PASTES.includes(nativeEvent.inputType);
    typing.type(event.target.value, isPasted);
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'Backspace' && typing.text === '' && pieces.length > 0) {
      event.preventDefault();
      typing.remove(pieces.length - 1);
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      typing.commit();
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
              onClick={() => typing.remove(position)}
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
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          value={typing.text}
        />
      </div>
      <div className={styles.insertButtons}>
        {PARTS.map((part) => (
          <Button
            key={part}
            disabled={disabled || parts.includes(part)}
            onClick={() => typing.insert({ kind: 'part', part })}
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
            onClick={() => typing.insert({ kind: 'separator', text })}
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
