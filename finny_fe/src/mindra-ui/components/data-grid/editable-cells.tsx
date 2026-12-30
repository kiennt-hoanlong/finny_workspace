import { useEffect, useId, useRef } from 'react';

import { useNumberText, usePasteCut } from '../../hooks';
import { cn, formatVnDecimal } from '../../utils';
import { Input } from '../input';
import { Lookup } from '../lookup';
import { DecimalInput } from '../number-input';
import styles from './data-grid.module.css';
import { useCellEditing } from './use-cell-editing';

import type { ComponentProps, KeyboardEvent, ReactNode, RefObject } from 'react';

import type { ILookupOption } from '../lookup';
import type { TGridCellType } from './data-grid';

interface IEditableCellFrameProps {
  type: TGridCellType;
  label: string;
  /** Text shown while not editing. */
  display: string;
  isEditing: boolean;
  displayRef: RefObject<HTMLButtonElement | null>;
  onStart: () => void;
  onDisplayKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
  /** Said under the cell, while editing or not. */
  note?: ReactNode;
  noteId?: string;
  /** A label of what the cell holds, such as a `Badge`, under its text. */
  tag?: ReactNode;
  /** What is wrong with the cell: it turns red, and its name and its tooltip say why. */
  problem?: string;
  /** The editor, shown while editing. */
  children: ReactNode;
}

/** The cell shows a full-size button; the editor replaces it while editing (Figma Focus state). */
const EditableCellFrame = ({
  type,
  label,
  display,
  isEditing,
  displayRef,
  onStart,
  onDisplayKeyDown,
  note = null,
  noteId,
  tag = null,
  problem,
  children,
}: IEditableCellFrameProps) => {
  const tagId = useId();
  const descriptions = [note ? noteId : undefined, tag ? tagId : undefined].filter(Boolean);
  return (
    <td
      data-editable=""
      className={cn(
        styles.cell,
        styles[type],
        styles.editable,
        problem && styles.problem,
        isEditing && styles.editing,
      )}
    >
      {isEditing ? (
        children
      ) : (
        <button
          ref={displayRef}
          aria-describedby={descriptions.join(' ') || undefined}
          aria-label={`${label}: ${[display, problem].filter(Boolean).join('. ')}`}
          className={styles.display}
          onClick={onStart}
          onKeyDown={onDisplayKeyDown}
          title={problem}
          type="button"
        >
          {display}
        </button>
      )}
      {tag ? (
        <div className={styles.cellTag} id={tagId}>
          {tag}
        </div>
      ) : null}
      {note ? (
        <p className={styles.cellNote} id={noteId} role="status">
          {note}
        </p>
      ) : null}
    </td>
  );
};

/** Focuses the editor once it appears and selects its text, so typing replaces the value. */
const useAutoFocus = () => {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);
  return ref;
};

/** What an editor needs from useCellEditing. */
interface IEditorState<T> {
  draft: T;
  setDraft: (value: T) => void;
  finish: (shouldSave: boolean, refocus: boolean, next?: T) => void;
  handleEditorKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
}

interface IEditCellProps<T> {
  value: T;
  /** Column name, also the accessible name of the editor (e.g. "Số tiền"). */
  label: string;
  onCommit: (value: T) => void;
}

interface ITextEditorProps extends Pick<ComponentProps<'input'>, 'maxLength' | 'onPaste'> {
  editor: IEditorState<string>;
  label: string;
  noteId: string | undefined;
  /** The text was changed, or put back by Escape. */
  onTextChange: () => void;
}

const TextEditor = ({ editor, label, noteId, onTextChange, ...input }: ITextEditorProps) => {
  const ref = useAutoFocus();
  return (
    <Input
      ref={ref}
      aria-describedby={noteId}
      aria-label={label}
      className={styles.cellEditor}
      onBlur={() => editor.finish(true, false)}
      value={editor.draft}
      onChange={(event) => {
        onTextChange();
        editor.setDraft(event.target.value);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') onTextChange();
        editor.handleEditorKeyDown(event);
      }}
      {...input}
    />
  );
};

interface IGridTextEditCellProps extends IEditCellProps<string> {
  /** The most characters the cell takes, and what is said under it once a paste was cut to them. */
  limit?: { maxLength: number; cutNote: ReactNode };
}

export const GridTextEditCell = ({ value, label, onCommit, limit }: IGridTextEditCellProps) => {
  const noteId = useId();
  const { isEditing, displayRef, start, handleDisplayKeyDown, ...editor } = useCellEditing(
    value,
    onCommit,
  );
  // Kept by the cell: Enter right after the paste closes the editor, and the text is cut all the same.
  const { isCut, handlePaste, handleChange } = usePasteCut();
  const note = isCut ? limit?.cutNote : null;
  return (
    <EditableCellFrame
      display={value}
      displayRef={displayRef}
      isEditing={isEditing}
      label={label}
      note={note}
      noteId={noteId}
      onDisplayKeyDown={handleDisplayKeyDown}
      onStart={start}
      type="text"
    >
      <TextEditor
        editor={editor}
        label={label}
        maxLength={limit?.maxLength}
        noteId={note ? noteId : undefined}
        onPaste={handlePaste}
        onTextChange={handleChange}
      />
    </EditableCellFrame>
  );
};

/** As for the fields: `DecimalInput`, `NumberInput`. */
type TNumberCellOptions = Pick<ComponentProps<typeof DecimalInput>, 'fractionDigits' | 'maxDigits'>;

interface IDecimalEditorProps extends TNumberCellOptions {
  editor: IEditorState<string | null>;
  label: string;
}

const DecimalEditor = ({ editor, label, ...options }: IDecimalEditorProps) => {
  const ref = useAutoFocus();
  return (
    <DecimalInput
      ref={ref}
      aria-label={label}
      className={styles.cellEditor}
      onBlur={() => editor.finish(true, false)}
      onKeyDown={editor.handleEditorKeyDown}
      onValueChange={editor.setDraft}
      value={editor.draft}
      {...options}
    />
  );
};

/** A number held as a decimal string (`1250.5`): every digit of a long one stays. */
export const GridDecimalEditCell = ({
  value,
  label,
  onCommit,
  fractionDigits = 0,
  maxDigits,
}: IEditCellProps<string | null> & TNumberCellOptions) => {
  const { isEditing, displayRef, start, handleDisplayKeyDown, ...editor } = useCellEditing(
    value,
    onCommit,
  );
  return (
    <EditableCellFrame
      display={value === null ? '' : formatVnDecimal(value, fractionDigits)}
      displayRef={displayRef}
      isEditing={isEditing}
      label={label}
      onDisplayKeyDown={handleDisplayKeyDown}
      onStart={start}
      type="number"
    >
      <DecimalEditor
        editor={editor}
        fractionDigits={fractionDigits}
        label={label}
        maxDigits={maxDigits}
      />
    </EditableCellFrame>
  );
};

/** The same cell over a number, for an amount a JavaScript number holds. */
export const GridNumberEditCell = ({
  value,
  onCommit,
  fractionDigits = 0,
  ...cell
}: IEditCellProps<number | null> & TNumberCellOptions) => {
  const [text, changeText] = useNumberText(value, onCommit, fractionDigits);
  return (
    <GridDecimalEditCell
      fractionDigits={fractionDigits}
      onCommit={changeText}
      value={text}
      {...cell}
    />
  );
};

interface ILookupCellOptions {
  options: ILookupOption[];
  codeLabel: string;
  nameLabel: string;
  emptyText: ReactNode;
}

interface ILookupEditorProps extends ILookupCellOptions {
  editor: IEditorState<string | null>;
  label: string;
}

const LookupEditor = ({ editor, label, ...lookup }: ILookupEditorProps) => {
  const ref = useAutoFocus();
  return (
    <Lookup
      ref={ref}
      aria-label={label}
      className={styles.cellEditor}
      onBlur={() => editor.finish(false, false)}
      onKeyDown={editor.handleEditorKeyDown}
      onValueChange={(next) => editor.finish(true, true, next)}
      value={editor.draft}
      {...lookup}
    />
  );
};

/** Lookup cell (account, partner…): the cell shows the code of the chosen option. */
export const GridLookupEditCell = ({
  value,
  label,
  onCommit,
  ...lookup
}: IEditCellProps<string | null> & ILookupCellOptions) => {
  const { isEditing, displayRef, start, handleDisplayKeyDown, ...editor } = useCellEditing(
    value,
    onCommit,
  );
  return (
    <EditableCellFrame
      display={lookup.options.find((option) => option.value === value)?.code ?? ''}
      displayRef={displayRef}
      isEditing={isEditing}
      label={label}
      onDisplayKeyDown={handleDisplayKeyDown}
      onStart={start}
      type="text"
    >
      <LookupEditor editor={editor} label={label} {...lookup} />
    </EditableCellFrame>
  );
};

/** What `GridCustomEditCell` hands to the editor it is given. */
export interface IGridCellEditor {
  /** Takes the field frame off the editor: goes on the field, as `className`. */
  className: string;
  /** Ends editing. `refocus` puts the focus back on the cell, as after Enter. */
  close: (refocus: boolean) => void;
}

interface IGridCustomEditCellProps {
  /** Column name, also part of the name of the cell (e.g. "Hạn thanh toán"). */
  label: string;
  /** Text shown while not editing. */
  display: string;
  type?: TGridCellType;
  /** What is wrong with the cell: it turns red, and its name and its tooltip say why. */
  problem?: string;
  /** A label of what the cell holds, such as a `Badge`, under its text. */
  tag?: ReactNode;
  /** The editor: a date field, a lookup that searches the server… It saves by itself. */
  children: (editor: IGridCellEditor) => ReactNode;
}

/** Focuses the first field of the editor once it appears and selects its text, if it has some. */
const focusEditor = (node: HTMLElement | null): void => {
  // The `<select>` of a Select hands the focus on to the field the user sees.
  const field = node?.querySelector<HTMLInputElement | HTMLSelectElement>('input, select');
  field?.focus();
  if (field instanceof HTMLInputElement) field.select();
};

/**
 * A cell with an editor of the caller's: click, Enter or F2 opens it, Escape or leaving the cell
 * closes it. The editor saves what is chosen and calls `close` when a choice ends the editing.
 */
export const GridCustomEditCell = ({
  label,
  display,
  type = 'text',
  problem,
  tag,
  children,
}: IGridCustomEditCellProps) => {
  const { isEditing, displayRef, start, finish, handleDisplayKeyDown } = useCellEditing<null>(
    null,
    () => undefined,
  );
  return (
    <EditableCellFrame
      display={display}
      displayRef={displayRef}
      isEditing={isEditing}
      label={label}
      onDisplayKeyDown={handleDisplayKeyDown}
      onStart={start}
      problem={problem}
      tag={tag}
      type={type}
    >
      <div
        ref={focusEditor}
        role="presentation"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) finish(false, false);
        }}
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || event.defaultPrevented) return;
          event.preventDefault();
          finish(false, true);
        }}
      >
        {children({ className: cn(styles.cellEditor), close: (refocus) => finish(false, refocus) })}
      </div>
    </EditableCellFrame>
  );
};
