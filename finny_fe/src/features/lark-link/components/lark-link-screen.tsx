import { useTranslation } from 'react-i18next';

import { isApiError } from '@/lib';
import { cn } from '@mindra-ui';

import { useOwnLarkLinkQuery } from '../hooks';
import { LarkLinkCard } from './lark-link-card';
import styles from './lark-link.module.css';

import type { ReactNode } from 'react';

interface ILarkLinkScreenProps {
  loading: ReactNode;
  renderError: (props: { onRetry: () => void; requestId?: string; error: Error }) => ReactNode;
  /** What stands over the screen: the round that came back from Lark. */
  children?: ReactNode;
}

/**
 * "Liên kết tài khoản Lark" (FIN-04 UC-03; Figma 1688:242276): open to every signed-in user who
 * has not resigned, with a company or not. Each person links their own account only.
 */
export const LarkLinkScreen = ({ loading, renderError, children }: ILarkLinkScreenProps) => {
  const { t } = useTranslation('larkLink');
  const query = useOwnLarkLinkQuery();

  const renderCard = (): ReactNode => {
    if (query.isPending) return loading;
    if (query.isError) {
      return renderError({
        onRetry: () => {
          void query.refetch();
        },
        requestId: isApiError(query.error) ? query.error.requestId : undefined,
        error: query.error,
      });
    }
    return <LarkLinkCard {...query.data} />;
  };

  return (
    <section className={styles.page}>
      <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('title')}</h1>
      <nav aria-label={t('breadcrumb')} className={cn(styles.breadcrumb, 'mindra-text-sm-regular')}>
        <span className={styles.crumb}>{t('accountMenu')}</span>
        <span aria-current="page" className={styles.crumb}>
          {t('title')}
        </span>
      </nav>
      <p className={cn(styles.intro, 'mindra-text-sm-regular')}>{t('intro')}</p>
      {renderCard()}
      {children}
    </section>
  );
};
