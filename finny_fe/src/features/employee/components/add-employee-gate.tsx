import { useTranslation } from 'react-i18next';

import { ReadGateDialog } from '@/features/approval';
import { getErrorTextKey } from '@/lib';

import type { IKeptRead } from '@/lib';

/** A read on its way: how it ends decides what comes in the place of this dialog. */
const READING: IKeptRead<unknown> = {
  data: undefined,
  failure: null,
  waiting: 'reading',
  isReading: true,
  retry: () => undefined,
};

/** Answers "Thêm nhân viên" at once, while the departments are read (2d). */
export const AddEmployeeGate = ({ onClose }: { onClose: () => void }) => {
  const { t } = useTranslation(['employee', 'common']);
  return (
    <ReadGateDialog
      closeLabel={t('action.cancel')}
      describeError={(error) => t(getErrorTextKey(error), { ns: 'common' })}
      onClose={onClose}
      reads={[READING]}
      title={t('form.createTitle')}
    />
  );
};
