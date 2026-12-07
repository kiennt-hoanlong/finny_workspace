import { useEffect, useRef } from 'react';

import { cn, formatVnNumber } from '../../utils';
import { Input } from '../input';
import { Lookup } from '../lookup';
import { NumberInput } from '../number-input';
import styles from './data-grid.module.css';
import { useCellEditing } from './use-cell-editing';

import type { KeyboardEvent, ReactNode, RefObject } from 'react';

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
  children,
}: IEditableCellFrameProps) => (
  <td className={cn(styles.cell, styles[type], styles.editable, isEditing && styles.editing)}>
    {isEditing ? (
      children
    ) : (
      <button
        ref={displayRef}
        aria-label={`${label}: ${display}`}
        className={styles.display}
        onClick={onStart}
        onKeyDown={onDisplayKeyDown}
        type="button"
      >
        {display}
      </button>
    )}
  </td>
);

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

const TextEditor = ({ editor, label }: { editor: IEditorState<string>; label: string }) => {
  const ref = useAutoFocus();
  return (
    <Input
      ref={ref}
      aria-label={label}
      className={styles.cellEditor}
      onBlur={() => editor.finish(true, false)}
      onChange={(event) => editor.setDraft(event.target.value)}
      onKeyDown={editor.handleEditorKeyDown}
      value={editor.draft}
    />
  );
};

export const GridTextEditCell = ({ value, label, onCommit }: IEditCellProps<string>) => {
  const { isEditing, displayRef, start, handleDisplayKeyDown, ...editor } = useCellEditing(
    value,
    onCommit,
  );
  return (
    <EditableCellFrame
      display={value}
      displayRef={displayRef}
      isEditing={isEditing}
      label={label}
      onDisplayKeyDown={handleDisplayKeyDown}
      onStart={start}
      type="text"
    >
      <TextEditor editor={editor} label={label} />
    </EditableCellFrame>
  );
};

interface INumberEditorProps {
  editor: IEditorState<number | null>;
  label: string;
  fractionDigits: number;
}

const NumberEditor = ({ editor, label, fractionDigits }: INumberEditorProps) => {
  const ref = useAutoFocus();
  return (
    <NumberInput
      ref={ref}
      aria-label={label}
      className={styles.cellEditor}
      fractionDigits={fractionDigits}
      onBlur={() => editor.finish(true, false)}
      onKeyDown={editor.handleEditorKeyDown}
      onValueChange={editor.setDraft}
      value={editor.draft}
    />
  );
};

export const GridNumberEditCell = ({
  value,
  label,
  onCommit,
  fractionDigits = 0,
}: IEditCellProps<number | null> & { fractionDigits?: number }) => {
  const { isEditing, displayRef, start, handleDisplayKeyDown, ...editor } = useCellEditing(
    value,
    onCommit,
  );
  return (
    <EditableCellFrame
      display={value === null ? '' : formatVnNumber(value, fractionDigits)}
      displayRef={displayRef}
      isEditing={isEditing}
      label={label}
      onDisplayKeyDown={handleDisplayKeyDown}
      onStart={start}
      type="number"
    >
      <NumberEditor editor={editor} fractionDigits={fractionDigits} label={label} />
    </EditableCellFrame>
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
