import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Callout } from '../callout';
import { ToastContext } from './toast-context';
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
 * The "Toast" of the Figma file: a Callout at the top right of the screen, gone after
 * `TOAST_DURATION_MS`. A newer sentence replaces the one on screen. A refusal is announced as an
 * alert, as the destructive Callout is.
 */
export const ToastProvider = ({ children }: { children: ReactNode }) => {
  const [toast, setToast] = useState<IToast | null>(null);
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

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext value={value}>
      {children}
      {toast ? (
        <div className={styles.region}>
          <Callout key={toast.id} className={styles.toast} title={toast.message} tone={toast.tone}>
            {toast.description}
          </Callout>
        </div>
      ) : null}
    </ToastContext>
  );
};
