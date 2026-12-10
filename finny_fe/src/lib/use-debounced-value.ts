import { useEffect, useState } from 'react';

/**
 * `value` once it has held still for `delayMs`: a search box asks the server when typing pauses,
 * not at every key. The first value comes at once; a value that changes again within the delay
 * is skipped.
 */
export const useDebouncedValue = <TValue>(value: TValue, delayMs: number): TValue => {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebounced(value);
    }, delayMs);
    return () => {
      window.clearTimeout(timer);
    };
  }, [value, delayMs]);

  return debounced;
};
