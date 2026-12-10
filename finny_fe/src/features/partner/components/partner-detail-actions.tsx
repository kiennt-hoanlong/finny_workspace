import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import {
  BREAKPOINT_QUERIES,
  Button,
  buttonVariants,
  IconButton,
  Menu,
  MenuItem,
  MoreHorizontalIcon,
  useMediaQuery,
} from '@mindra-ui';

import type { TPartnerDetailAction } from '../types';

interface IPartnerDetailActionsProps {
  actions: TPartnerDetailAction[];
}

/**
 * Actions of the title row of design 4.3. Each is a button from its `buttonFrom` width up and an
 * item of the "…" menu below it; the menu leads the row. So a desktop shows every action as a
 * button, a tablet keeps "Ngừng dùng" and "Xóa" as buttons, and a phone has only "…".
 */
export const PartnerDetailActions = ({ actions }: IPartnerDetailActionsProps) => {
  const { t } = useTranslation('partner');
  const navigate = useNavigate();
  const isTablet = useMediaQuery(BREAKPOINT_QUERIES.tablet);
  const isDesktop = useMediaQuery(BREAKPOINT_QUERIES.desktop);
  const isButton = (action: TPartnerDetailAction): boolean =>
    action.buttonFrom === 'desktop' ? isDesktop : isTablet;
  const buttons = actions.filter(isButton);
  const folded = actions.filter((action) => !isButton(action));

  const handleSelect = (action: TPartnerDetailAction): void => {
    if ('to' in action) {
      void navigate(action.to);
      return;
    }
    action.onSelect();
  };

  return (
    <>
      {folded.length > 0 ? (
        <Menu
          align="end"
          trigger={
            <IconButton aria-label={t('list.more')} variant="outline">
              <MoreHorizontalIcon />
            </IconButton>
          }
        >
          {folded.map((action) => (
            <MenuItem
              key={action.id}
              disabled={action.isDisabled}
              onSelect={() => handleSelect(action)}
              variant={action.isDestructive ? 'destructive' : 'default'}
            >
              {action.label}
            </MenuItem>
          ))}
        </Menu>
      ) : null}
      {buttons.map((action) => {
        const variant = action.isDestructive ? 'destructive' : 'outline';
        // A link cannot be disabled, so a disabled action is a button whatever it leads to.
        return 'to' in action && !action.isDisabled ? (
          <Link key={action.id} className={buttonVariants({ variant })} to={action.to}>
            {action.label}
          </Link>
        ) : (
          <Button
            key={action.id}
            disabled={action.isDisabled}
            onClick={() => handleSelect(action)}
            variant={variant}
          >
            {action.label}
          </Button>
        );
      })}
    </>
  );
};
