import { useTranslation } from 'react-i18next';

import { Button } from '@mindra-ui';

import type { ComponentProps } from 'react';

import type { IPartnerNumberReveal } from '../use-partner-number-reveal';

interface IPartnerRevealButtonProps {
  reveal: IPartnerNumberReveal;
  /** The number it stands by, for whoever does not see where it stands: "Hiện Số giấy tờ". */
  field: string;
  size?: ComponentProps<typeof Button>['size'];
}

/**
 * Beside a masked number of a person: "Hiện", then "Ẩn" while the numbers show in full (QT-34 b).
 * It keeps the focus while they are on their way, and another press then asks for nothing: each
 * request is a line of the log.
 */
export const PartnerRevealButton = ({ reveal, field, size = 'sm' }: IPartnerRevealButtonProps) => {
  const { t } = useTranslation('partner');
  const { shown, isPending, toggle } = reveal;

  return (
    <Button
      aria-disabled={isPending}
      aria-label={t(shown ? 'detail.hideOf' : 'detail.revealOf', { field })}
      onClick={isPending ? undefined : toggle}
      size={size}
      variant="outline"
    >
      {t(shown ? 'detail.hide' : 'detail.reveal')}
    </Button>
  );
};
