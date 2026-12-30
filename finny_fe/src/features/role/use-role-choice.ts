import { useState } from 'react';

import { isRoleRefusal } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';

import { findChoiceConflict, findChosenConflict, listPairRoles, sortRoles } from './change-format';
import { assignRolesFormSchema } from './schemas';

import type { ECompanyRole, ICompanyRoles, IRoleConflict } from '@finny/shared';

import type { TAssignRolesForm } from './schemas';

/** The question of 3d or 3g, and the role it was asked about before it is chosen. */
interface IPairQuestion {
  conflict: IRoleConflict;
  role?: ECompanyRole;
}

/**
 * The roles chosen in "Gán vai trò" (FIN-01 UC 4.9, step 3). A pair the company allows is asked
 * about as soon as its second role is chosen, and "Vẫn gán" only keeps the choice (3d, 3g); a pair
 * it does not allow makes the choice a refused one, said at once (3c, 3g).
 */
export const useRoleChoice = (block: ICompanyRoles, onChange: () => void) => {
  const { control, handleSubmit, setValue } = useForm<TAssignRolesForm>({
    resolver: zodResolver(assignRolesFormSchema),
    defaultValues: { roles: [] },
  });
  const roles = useWatch({ control, name: 'roles' });
  const [question, setQuestion] = useState<IPairQuestion | null>(null);
  /** The roles "Vẫn gán" was said of: a role taken out of the choice is asked about again. */
  const [agreedRoles, setAgreedRoles] = useState<ECompanyRole[]>([]);
  /** "Vẫn gán" to the backend, about a pair the page does not know: for that very choice only. */
  const [isLateAgreed, setIsLateAgreed] = useState(false);
  const conflict = findChosenConflict(block, roles);
  const isPairConfirmed =
    isLateAgreed ||
    (conflict !== null && listPairRoles(conflict).every((role) => agreedRoles.includes(role)));

  const choose = (next: ECompanyRole[]): void => {
    setValue('roles', sortRoles(next), { shouldDirty: true });
    setIsLateAgreed(false);
    onChange();
  };
  const toggle = (role: ECompanyRole): void => {
    if (roles.includes(role)) {
      setAgreedRoles(agreedRoles.filter((each) => each !== role));
      choose(roles.filter((each) => each !== role));
      return;
    }
    const met = findChoiceConflict(block, roles, role);
    if (met && !isRoleRefusal(met)) setQuestion({ conflict: met, role });
    else choose([...roles, role]);
  };

  return {
    roles,
    /** The refusal the roles chosen meet. */
    refusal: conflict && isRoleRefusal(conflict) ? conflict : null,
    isPairConfirmed,
    question: question?.conflict ?? null,
    toggle,
    dropQuestion: () => setQuestion(null),
    confirmPair: (): void => {
      if (!question) {
        setIsLateAgreed(true);
        return;
      }
      setAgreedRoles([...agreedRoles, ...listPairRoles(question.conflict)]);
      if (question.role) choose([...roles, question.role]);
      setQuestion(null);
    },
    /** A pair left over from a refused choice was never asked about: `onSave` waits for it. */
    submit: (onSave: () => void) =>
      handleSubmit(() => {
        if (conflict && !isPairConfirmed) setQuestion({ conflict });
        else onSave();
      }),
  };
};
