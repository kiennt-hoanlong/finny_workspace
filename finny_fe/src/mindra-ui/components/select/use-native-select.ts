import { useCallback, useState } from 'react';

import type { Ref } from 'react';

const VALUE_PROPERTY = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');

const readValue = (select: HTMLSelectElement): string =>
  String(VALUE_PROPERTY?.get?.call(select) ?? '');

/** The selected value, or null when no option is selected (code set a value no option has). */
const readSelection = (select: HTMLSelectElement): string | null =>
  select.selectedIndex === -1 ? null : readValue(select);

const writeValue = (select: HTMLSelectElement, value: string) => {
  VALUE_PROPERTY?.set?.call(select, value);
};

/** Hands the element to a caller's ref; returns how to detach it (React 19 ref cleanup). */
const attachRef = (ref: Ref<HTMLSelectElement> | undefined, select: HTMLSelectElement) => {
  if (typeof ref === 'function') {
    const cleanup = ref(select);
    return typeof cleanup === 'function' ? cleanup : () => ref(null);
  }
  if (!ref) return () => undefined;
  // Filling a caller's ref object is what a ref is for.
  // eslint-disable-next-line no-param-reassign
  ref.current = select;
  return () => {
    // eslint-disable-next-line no-param-reassign
    ref.current = null;
  };
};

/**
 * The hidden native <select> behind a Select: it holds the value for forms (name, submit,
 * reset) and for form libraries that read `ref.value` (react-hook-form `register`). Returns
 * its selection as state (null: no option selected), kept in sync with a choice, `select.value = …`
 * from code and a form reset. `adoptValue` records the option the browser falls back to when the
 * options change.
 */
export const useNativeSelect = (initialValue: string | null, ownRef?: Ref<HTMLSelectElement>) => {
  const [select, setSelect] = useState<HTMLSelectElement | null>(null);
  const [nativeValue, setNativeValue] = useState(initialValue);

  const attachSelect = useCallback(
    (element: HTMLSelectElement | null) => {
      if (!element) return undefined;
      const syncValue = () => setNativeValue(readSelection(element));
      const syncAfterReset = () => queueMicrotask(syncValue);
      // Code that assigns `select.value` (react-hook-form setValue/reset) fires no event.
      Object.defineProperty(element, 'value', {
        configurable: true,
        get: () => readValue(element),
        set: (next: string) => {
          writeValue(element, next);
          syncValue();
        },
      });
      const { form } = element;
      element.addEventListener('change', syncValue);
      form?.addEventListener('reset', syncAfterReset);
      setSelect(element);
      const detachOwnRef = attachRef(ownRef, element);
      syncValue();
      return () => {
        Reflect.deleteProperty(element, 'value');
        element.removeEventListener('change', syncValue);
        form?.removeEventListener('reset', syncAfterReset);
        setSelect(null);
        detachOwnRef();
      };
    },
    [ownRef],
  );

  /** Sets the value as a user choice: change event, so onChange and form libraries see it. */
  const commitValue = (value: string) => {
    if (!select) return;
    writeValue(select, value);
    select.dispatchEvent(new Event('change', { bubbles: true }));
  };

  /** Tells onBlur listeners of the <select> that the field was left. */
  const reportBlur = () => {
    select?.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
  };

  return { attachSelect, nativeValue, adoptValue: setNativeValue, commitValue, reportBlur };
};
