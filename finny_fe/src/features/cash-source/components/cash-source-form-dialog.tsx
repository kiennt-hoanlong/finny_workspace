import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import {
  getCashSourceFormRules,
  toCashSourceValues,
  toNewCashSourceValues,
} from '../cash-source-view';
import { useCashSourceForm } from '../use-cash-source-form';
import { useCheckCashSourceMutation, useUpdateCashSourceMutation } from '../use-cash-source-save';
import { CashSourceCreateSend } from './cash-source-create-send';
import { CashSourceFormShell } from './cash-source-form-shell';

import type { ICashSource, ICashSourceOptions, ICashSourceSaved } from '@finny/shared';

import type { ICheckedCashSource } from '../use-cash-source-save';

interface IAddCashSourceDialogProps {
  /** The accounts and the eligible custodians, read as the form opens (bước 2). */
  options: ICashSourceOptions;
  onClose: () => void;
  /** Sent to the CEO, the list read again. */
  onSent: (saved: ICashSourceSaved) => void;
}

/**
 * "Thêm nguồn tiền" (UC 4.16 bước 2, 3): "Lưu" checks 3a to 3m without saving, then the send
 * dialog opens over the form; "Không" there leaves the form as it was.
 */
export const AddCashSourceDialog = ({ options, onClose, onSent }: IAddCashSourceDialogProps) => {
  const { t } = useTranslation('cashSource');
  const form = useCashSourceForm(toNewCashSourceValues(options));
  const [checked, setChecked] = useState<ICheckedCashSource | null>(null);
  const check = useCheckCashSourceMutation(setChecked);

  return (
    <>
      <CashSourceFormShell
        description={t('dialog.addDescription')}
        error={check.error}
        form={form}
        isPending={check.isPending}
        onClose={onClose}
        onSave={(values) => check.mutate(values)}
        options={options}
        rules={getCashSourceFormRules(null)}
        source={null}
        title={t('dialog.addTitle')}
      />
      {checked ? (
        <CashSourceCreateSend checked={checked} onCancel={() => setChecked(null)} onSent={onSent} />
      ) : null}
    </>
  );
};

interface IEditCashSourceDialogProps {
  source: ICashSource;
  onClose: () => void;
  onSaved: (saved: ICashSourceSaved) => void;
}

/**
 * "Sửa" (luồng sửa bước 1): saved at once. The code is never edited (issue #23), the five fields
 * of QT-59 f are shown only once confirmed, an inactive source keeps to its name (issue #20), the
 * custodian is changed by its own button.
 */
export const EditCashSourceDialog = ({ source, onClose, onSaved }: IEditCashSourceDialogProps) => {
  const { t } = useTranslation('cashSource');
  const rules = getCashSourceFormRules(source);
  const form = useCashSourceForm(toCashSourceValues(source), rules.isOnlyNameEditable);
  const update = useUpdateCashSourceMutation(source, onSaved);

  return (
    <CashSourceFormShell
      error={update.error}
      form={form}
      isPending={update.isPending}
      onClose={onClose}
      onSave={(values) => update.mutate(values)}
      options={null}
      rules={rules}
      source={source}
      title={t('dialog.editTitle', { code: source.code })}
    />
  );
};
