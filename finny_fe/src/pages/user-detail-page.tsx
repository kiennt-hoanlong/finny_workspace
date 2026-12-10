import { PageTitle } from '@/components/common';
import { UserBreadcrumb, UserDetail } from '@/features/user';

import { UserLoader } from './user-loader';
import styles from './user-page.module.css';

import type { IUserDetail } from '@finny/shared';

const renderPage = (user: IUserDetail) => (
  <article className={styles.page}>
    <PageTitle title={user.name} />
    <UserBreadcrumb />
    {/* Another account is another page: its notices and dialogs start over. */}
    <UserDetail key={user.id} user={user} />
  </article>
);

/**
 * FIN-01 UC 4.5 "Khóa và mở khóa người dùng" (Figma 736:330071). The change history and the
 * role assignment of the design belong to later stories.
 */
export const UserDetailPage = () => <UserLoader>{renderPage}</UserLoader>;
