import { useRef, useState } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { hasErrorCode } from '@/lib';
import { useToast } from '@mindra-ui';

import { composeVoucherTypePath, DECLARE_REGULATION_PATH } from './config';
import { useCreateVoucherTypeMutation, useUpdateVoucherTypeMutation } from './hooks';
import { readMissingRegulation } from './voucher-type-view';

import type { IVoucherTypeDetail, IVoucherTypeInput } from '@finny/shared';

import type { IMissingRegulation, TRegulationChoice } from './types';

/** 3b: the save the warning holds back, and who lacks a regulation. */
interface IHeldSave {
  input: IVoucherTypeInput;
  missing: IMissingRegulation;
}

/**
 * "Lưu" of the detail (4.10 bước 2, 3, 3b). Added: "Đã thêm loại chứng từ PC", the detail of the new
 * type opens. Saved: "Đã lưu loại chứng từ PC", the detail stays. A custom form with no regulation
 * holds the save until "Vẫn lưu" or "Khai báo quy chế" sends it again, acknowledged; the latter
 * then opens the regulations (UC 4.7).
 */
export const useVoucherTypeSave = (
  type: IVoucherTypeDetail | null,
  onSaved: (saved: IVoucherTypeDetail) => void,
) => {
  const { t } = useTranslation('voucherType');
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [held, setHeld] = useState<IHeldSave | null>(null);
  // Read once the save is done; the choice is made before it is sent.
  const choice = useRef<TRegulationChoice | null>(null);

  const handleSaved = (saved: IVoucherTypeDetail): void => {
    setHeld(null);
    showToast(t(type ? 'notice.saved' : 'notice.added', { code: saved.code }));
    onSaved(saved);
    if (choice.current === 'declare') {
      void navigate(DECLARE_REGULATION_PATH);
    } else if (type === null) {
      void navigate(composeVoucherTypePath(saved.id), { replace: true });
    }
  };
  const create = useCreateVoucherTypeMutation(handleSaved);
  const update = useUpdateVoucherTypeMutation(handleSaved);
  const mutation = type ? update : create;

  /** The held save failed for another reason: back to the form, which says it; "Lưu" starts over. */
  const dropHeldSave = (): void => {
    setHeld(null);
    choice.current = null;
  };

  const send = (input: IVoucherTypeInput): void => {
    const onError = (error: unknown): void => {
      if (hasErrorCode(error, EApiErrorCode.VoucherTypeRegulationMissing)) {
        setHeld({ input, missing: readMissingRegulation(error.mentions) });
      } else {
        dropHeldSave();
      }
    };
    if (type) update.mutate({ id: type.id, input }, { onError });
    else create.mutate(input, { onError });
  };

  const save = (input: IVoucherTypeInput): void => {
    choice.current = null;
    send(input);
  };

  const choose = (chosen: TRegulationChoice): void => {
    if (held === null) return;
    choice.current = chosen;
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
    isPending: mutation.isPending,
    /** Forgets the last refusal, as the form goes back to reading. */
    reset: mutation.reset,
    /** The refusal to show on the form; the 3b warning is the dialog, not a refusal. */
    error: isHeldError ? null : mutation.error,
  };
};
