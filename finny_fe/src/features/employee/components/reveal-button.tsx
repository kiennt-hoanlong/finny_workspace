import { useTranslation } from 'react-i18next';

import { Button } from '@mindra-ui';

import type { EEmployeePersonalField } from '@finny/shared';
import type { ComponentProps } from 'react';

import type { useRevealedNumbers } from './use-revealed-numbers';

interface IRevealButtonProps {
  field: EEmployeePersonalField;
  revealed: ReturnType<typeof useRevealedNumbers>;
  size?: ComponentProps<typeof Button>['size'];
}

/** Beside a masked number: "Hiện", then "Ẩn" while it shows in full (QT-21a d j). */
export const RevealButton = ({ field, revealed, size }: IRevealButtonProps) => {
  const { t } = useTranslation('employee');
  const isShown = revealed.shown[field] !== undefined;
  return (
    <Button
      disabled={revealed.isPending}
      onClick={() => (isShown ? revealed.hide(field) : revealed.reveal(field))}
      size={size}
      type="button"
      variant="outline"
    >
      {t(isShown ? 'action.hide' : 'action.reveal')}
    </Button>
  );
};
