import { AUDIT_WARNING_ACTIONS } from '@finny/shared';

import { Badge } from '@mindra-ui';

import { useAuditLabels } from '../use-audit-labels';

const WARNING_ACTIONS: ReadonlySet<string> = new Set(AUDIT_WARNING_ACTIONS);

/**
 * The action of a line as a badge (UC-02 step 2). Xóa, Hủy, Mở lại, Bị từ chối, Khóa tạm and
 * Khóa khẩn warn, to be seen at once; the name says so too, not the colour alone.
 */
export const AuditActionBadge = ({ action }: { action: string }) => {
  const { actionName } = useAuditLabels();
  const isWarning = WARNING_ACTIONS.has(action);

  return (
    <Badge
      data-warning={isWarning ? 'true' : undefined}
      variant={isWarning ? 'warning' : 'secondary'}
    >
      {actionName(action)}
    </Badge>
  );
};
