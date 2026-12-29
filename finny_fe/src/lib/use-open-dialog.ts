import { useEffect, useRef, useState } from 'react';

import { useIsMounted } from './use-is-mounted';

interface IOpenDialog<T> {
  dialog: T;
  /** Which opening of a dialog this is: the same dialog opened again is another one. */
  turn: number;
}

let lastTurn = 0;
/** The dialog on screen, of whichever part of the page: a page has one at a time. */
let currentTurn: number | null = null;

/** Whether any part of the page has a dialog open. Read it when an answer comes late. */
export const hasOpenDialog = (): boolean => currentTurn !== null;

const leaveTurn = (turn: number | null): void => {
  if (currentTurn === turn) currentTurn = null;
};

/**
 * The dialog a screen has open (`null` for none). A save goes on after its form was left (FIN-02
 * mục 2.3 dòng 8), so what it does once answered goes through `finish`: by then another form may be
 * open, with input in it that nobody agreed to lose. Never close a dialog there in another way.
 * `isPageThere` is given by a part that may go before its page does: the detail of a row that the
 * write itself takes off the list.
 */
export const useOpenDialog = <T>(isPageThere?: () => boolean) => {
  const [opened, setOpened] = useState<IOpenDialog<T> | null>(null);
  const isMounted = useIsMounted();
  const isThere = isPageThere ?? isMounted;
  const ownTurn = useRef<number | null>(null);
  const turn = opened?.turn ?? null;

  const open = (dialog: T): void => {
    lastTurn += 1;
    currentTurn = lastTurn;
    ownTurn.current = lastTurn;
    setOpened({ dialog, turn: lastTurn });
  };
  const close = (): void => {
    leaveTurn(ownTurn.current);
    setOpened(null);
  };

  // The page goes away with its dialog.
  useEffect(() => () => leaveTurn(ownTurn.current), []);

  return {
    dialog: opened?.dialog ?? null,
    open,
    close,
    /**
     * The write sent from this dialog is answered: closes it, and says whether the screen may go on
     * as after any save (select the row, move). `false` once its page was left, or while another
     * dialog is open: the screen only tells that it was saved.
     */
    finish: (): boolean => {
      if (!isThere() || (currentTurn !== null && currentTurn !== turn)) return false;
      close();
      return true;
    },
    /** For a write no dialog sent ("Dùng lại"): whether its page is there, free of dialogs. */
    isClear: (): boolean => isThere() && currentTurn === null,
  };
};
