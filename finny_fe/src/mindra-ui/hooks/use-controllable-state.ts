import { useState } from 'react';

interface IControllableStateOptions<T> {
  /** Set to control the state from outside; leave undefined to let the component own it. */
  value?: T;
  defaultValue: T;
  onChange?: (value: T) => void;
}

/** State that is either owned by the component or controlled through `value` + `onChange`. */
export const useControllableState = <T>({
  value,
  defaultValue,
  onChange,
}: IControllableStateOptions<T>) => {
  const [ownValue, setOwnValue] = useState(defaultValue);
  const isControlled = value !== undefined;

  const setValue = (next: T) => {
    if (!isControlled) setOwnValue(next);
    onChange?.(next);
  };

  return [isControlled ? value : ownValue, setValue] as const;
};
