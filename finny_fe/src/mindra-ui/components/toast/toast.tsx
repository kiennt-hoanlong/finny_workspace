import { use, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { createPortal } from 'react-dom';

import { Callout } from '../callout';
import { ToastContext, ToastOutletContext } from './toast-context';
import styles from './toast.module.css';

import type { ReactNode } from 'react';

import type { TToastTone } from './toast-context';

/** How long a toast stays on screen (FIN-01 NFR 19 a: five seconds). */
export const TOAST_DURATION_MS = 5000;

interface IToast {
  id: number;
  message: string;
  tone: TToastTone;
  description: string | undefined;
}

/**
 * Goes in a modal dialog that stays open after a write, for the sentence to stand over it, in the
 * same corner of the screen: the dialog covers the page, and nothing of the page is read out then.
 */
export const ToastOutlet = () => <div ref={use(ToastOutletContext)} className={styles.outlet} />;

/**
 * The "Toast" of the Figma file: a Callout at the top right of the screen, gone after
 * `TOAST_DURATION_MS`. A newer sentence replaces the one on screen. A refusal is announced as an
 * alert, as the destructive Callout is.
 */
export const ToastProvider = ({ children }: { children: ReactNode }) => {
  const [toast, setToast] = useState<IToast | null>(null);
  /** The elements lent by the dialogs in the page, the last one opened last. */
  const [outlets, setOutlets] = useState<HTMLElement[]>([]);
  const nextId = useRef(0);

  const showToast = useCallback(
    (message: string, tone: TToastTone = 'success', description?: string): void => {
      nextId.current += 1;
      setToast({ id: nextId.current, message, tone, description });
    },
    [],
  );

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const lendOutlet = useCallback((node: HTMLElement | null) => {
    if (!node) return undefined;
    setOutlets((lent) => [...lent, node]);
    return () => setOutlets((lent) => lent.filter((outlet) => outlet !== node));
  }, []);

  const value = useMemo(() => ({ showToast }), [showToast]);
  const outlet = outlets.at(-1);
  const region = toast ? (
    <div className={styles.region}>
      <Callout key={toast.id} className={styles.toast} title={toast.message} tone={toast.tone}>
        {toast.description}
      </Callout>
    </div>
  ) : null;

  return (
    <ToastContext value={value}>
      <ToastOutletContext value={lendOutlet}>{children}</ToastOutletContext>
      {outlet ? createPortal(region, outlet) : region}
    </ToastContext>
  );
};
