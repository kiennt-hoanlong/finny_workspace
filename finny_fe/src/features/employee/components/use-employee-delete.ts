import { useState } from 'react';

import { EEmployeeWarning } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { readFieldMessages, readWarning } from '../format';
import { useDeleteEmployeeMutation } from '../hooks';

/**
 * The delete flow (QT-23.2): the backend answers every reason the record cannot go (X1b to X1f),
 * shown above the page as Figma 739:102867 draws it; otherwise the question of X1, then the delete.
 */
export const useEmployeeDelete = (
  employeeId: string,
  onDeleted: () => void,
  /** Whether the page is free of dialogs: the question never covers a form being filled in. */
  isPageClear: () => boolean,
) => {
  const { t } = useTranslation('employee');
  const remove = useDeleteEmployeeMutation();
  const [blocked, setBlocked] = useState<string[]>([]);
  const [question, setQuestion] = useState<string | null>(null);

  const readReasons = (error: unknown): string[] =>
    readFieldMessages(error).map(({ key, mentions }) => t(key, { mention: mentions.join(', ') }));

  const start = (): void => {
    setBlocked([]);
    remove.mutate(
      { id: employeeId, acknowledged: [] },
      {
        onSuccess: onDeleted,
        onError: (error) => {
          const warning = readWarning(error);
          if (warning?.code === EEmployeeWarning.DeleteIrreversible) {
            if (!isPageClear()) return;
            const [code = '', name = '', company = ''] = warning.mentions;
            setQuestion(t('warning.EMPLOYEE_DELETE_IRREVERSIBLE', { code, name, company }));
            return;
          }
          setBlocked(readReasons(error));
        },
      },
    );
  };

  const confirm = (): void =>
    remove.mutate(
      { id: employeeId, acknowledged: [EEmployeeWarning.DeleteIrreversible] },
      {
        onSuccess: onDeleted,
        onError: (error) => {
          // The record came into use while the question was open: the page says why, as at once.
          const reasons = readReasons(error);
          if (reasons.length > 0) {
            setQuestion(null);
            setBlocked(reasons);
          }
        },
      },
    );

  const closeQuestion = (): void => {
    setQuestion(null);
    remove.reset();
  };

  /** Another action starts: what the last delete was refused for goes. */
  const forget = (): void => {
    setBlocked([]);
    remove.reset();
  };

  return {
    forget,
    blocked,
    question,
    start,
    confirm,
    closeQuestion,
    isPending: remove.isPending,
    // The question of X1 comes back as a 409; it is asked, not shown as a failure.
    error: readWarning(remove.error) ? null : remove.error,
  };
};
