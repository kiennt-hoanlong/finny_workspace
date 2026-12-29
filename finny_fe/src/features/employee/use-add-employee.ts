import { useState } from 'react';

import { useReadFormOptionsMutation } from './hooks';

/**
 * "Thêm nhân viên" (FIN-01 UC 4.8, 2d): the departments are read again at the click, and a company
 * with none in use gets a sentence instead of the form. When they cannot be read the form opens all
 * the same: it says why, and how to try again.
 */
export const useAddEmployee = () => {
  const [isOpen, setIsOpen] = useState(false);
  const { mutate, reset, data, isPending } = useReadFormOptionsMutation();
  const start = (): void =>
    mutate(undefined, {
      onSettled: (options) => setIsOpen(options?.departments.length !== 0),
    });
  return {
    start,
    close: () => setIsOpen(false),
    /** Left while the departments are read: their answer opens nothing. */
    cancelStart: reset,
    isOpen,
    isStarting: isPending,
    isWithoutDepartment: data?.departments.length === 0,
  };
};
