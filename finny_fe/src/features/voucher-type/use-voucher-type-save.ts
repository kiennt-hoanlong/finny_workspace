import { useRef, useState } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { hasErrorCode, useIsMounted } from '@/lib';
import { useToast } from '@mindra-ui';

import { composeVoucherTypePath, DECLARE_REGULATION_PATH } from './config';
import {
  useCreateVoucherTypeMutation,
  useIsSavingVoucherType,
  useUpdateVoucherTypeMutation,
} from './hooks';
import { readMissingRegulation } from './voucher-type-view';

import type { IVoucherTypeDetail, IVoucherTypeInput } from '@finny/shared';

import type { IMissingRegulation, TRegulationChoice } from './types';

/**
 * Before another page opens, so that the form is no more an unsaved one by then. `isLeft`: the form
 * was left while it was saving.
 */
type TOnSaved = (saved: IVoucherTypeDetail, isLeft: boolean) => void;

/** One "Lưu", with its second sending of 3b: a later one may be on its way when this is answered. */
interface ISaveAttempt {
  onSaved: TOnSaved;
  choice: TRegulationChoice | null;
  isLeft: boolean;
  /** The version the edit was made on; the second sending of 3b keeps it. */
  expectedUpdatedAt: string;
}

/** 3b: the save the warning holds back, and who lacks a regulation. */
interface IHeldSave {
  input: IVoucherTypeInput;
  missing: IMissingRegulation;
}

/**
 * "Lưu" of the detail (4.10 bước 2, 3, 3b). Added: "Đã thêm loại chứng từ PC", the detail of the new
 * type opens. Saved: "Đã lưu loại chứng từ PC", the detail stays. A custom form with no regulation
 * holds the save until "Vẫn lưu" or "Khai báo quy chế" sends it again, acknowledged; the latter
 * then opens the regulations (UC 4.7). A form left while it was saving (`reset`, or another page)
 * only says that it was saved: nothing opens.
 */
export const useVoucherTypeSave = (type: IVoucherTypeDetail | null) => {
  const { t } = useTranslation('voucherType');
  const { showToast } = useToast();
  const navigate = useNavigate();
  const isMounted = useIsMounted();
  const [held, setHeld] = useState<IHeldSave | null>(null);
  /** The save of the form as it is now, and which save each sending was for. */
  const current = useRef<ISaveAttempt | null>(null);
  const attempts = useRef(new WeakMap<object, ISaveAttempt>());

  const handleSaved = (saved: IVoucherTypeDetail, sent: object): void => {
    const attempt = attempts.current.get(sent);
    const isLeft = attempt?.isLeft !== false || !isMounted();
    showToast(t(type ? 'notice.saved' : 'notice.added', { code: saved.code }));
    attempt?.onSaved(saved, isLeft);
    if (isLeft) return;
    setHeld(null);
    if (attempt.choice === 'declare') {
      void navigate(DECLARE_REGULATION_PATH);
    } else if (type === null) {
      void navigate(composeVoucherTypePath(saved.id), { replace: true });
    }
  };
  const create = useCreateVoucherTypeMutation(handleSaved);
  const update = useUpdateVoucherTypeMutation(handleSaved);
  const mutation = type ? update : create;
  const isTypeSaving = useIsSavingVoucherType(type?.id ?? null);
  /** The page was left while it saved the type, then opened again before the answer. */
  const [wasSavingAtOpening] = useState(isTypeSaving);

  /** The held save failed for another reason: back to the form, which says it; "Lưu" starts over. */
  const dropHeldSave = (): void => {
    setHeld(null);
    if (current.current) current.current.choice = null;
  };

  const send = (input: IVoucherTypeInput): void => {
    const onError = (error: unknown): void => {
      if (hasErrorCode(error, EApiErrorCode.VoucherTypeRegulationMissing)) {
        setHeld({ input, missing: readMissingRegulation(error.mentions) });
      } else {
        dropHeldSave();
      }
    };
    const attempt = current.current;
    if (attempt === null) return;
    const remember = <T extends object>(sent: T): T => {
      attempts.current.set(sent, attempt);
      return sent;
    };
    const { expectedUpdatedAt } = attempt;
    if (type)
      update.mutate(remember({ id: type.id, input: { ...input, expectedUpdatedAt } }), { onError });
    else create.mutate(remember(input), { onError });
  };

  /** `expectedUpdatedAt`: the version the form was filled from; a new type has none. */
  const save = (
    input: IVoucherTypeInput,
    expectedUpdatedAt: string,
    handleDone: TOnSaved,
  ): void => {
    current.current = { onSaved: handleDone, choice: null, isLeft: false, expectedUpdatedAt };
    send(input);
  };

  const choose = (chosen: TRegulationChoice): void => {
    if (held === null || current.current === null) return;
    current.current.choice = chosen;
    send({
      ...held.input,
      acknowledgeMissingRegulation: true,
      ...(chosen === 'declare' ? { isDeclaringRegulation: true } : {}),
    });
  };

  const isHeldError = hasErrorCode(mutation.error, EApiErrorCode.VoucherTypeRegulationMissing);

  return {
    save,
    choose,
    held: held?.missing ?? null,
    /**
     * The save of a form left meanwhile counts: the next one is made on its answer, or the server
     * would take the two for saves of two tabs (FIN-01 mục 6 dòng 7).
     */
    isPending: mutation.isPending || isTypeSaving,
    /** What is on screen is older than the save on its way: an edit begun on it would be refused. */
    isOpenedOnOldReading: wasSavingAtOpening && isTypeSaving,
    /** The form goes back to reading: whatever "Lưu" is answered now is not asked about there. */
    leave: () => {
      if (current.current) current.current.isLeft = true;
      setHeld(null);
      mutation.reset();
    },
    /** The refusal to show on the form; the 3b warning is the dialog, not a refusal. */
    error: isHeldError ? null : mutation.error,
  };
};
