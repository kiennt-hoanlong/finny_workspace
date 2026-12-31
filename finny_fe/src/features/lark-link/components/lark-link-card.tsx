import { useTranslation } from 'react-i18next';

import { ConfirmPasswordDialog, useSessionQuery } from '@/features/auth';
import { Button, Callout, Card, cn } from '@mindra-ui';

import { formatLarkAccount, formatLarkOwner } from '../format';
import { useLarkLinkStart } from '../use-lark-link-start';
import { useLarkUnlink } from '../use-lark-unlink';
import { LarkLinkMessageDialog } from './lark-link-message-dialog';
import styles from './lark-link.module.css';
import { UnlinkDialog } from './unlink-dialog';

import type { ILarkLinkStatus } from '@finny/shared';

/**
 * "Tài khoản Lark" (FIN-04 UC-03, step 2): the account the user is linked to, and what they may do
 * about it. A link that signs its owner in offers "Đổi tài khoản Lark"; any other state offers
 * "Đăng nhập Lark", with a line asking to confirm an account Finny matched by itself. Without a
 * connection to Lark the button is dimmed and the reason stands beside it (E1); a link can still
 * be removed.
 */
export const LarkLinkCard = ({ isLarkConnected, link }: ILarkLinkStatus) => {
  const { t } = useTranslation('larkLink');
  const userName = useSessionQuery().data?.name;
  const start = useLarkLinkStart();
  const unlink = useLarkUnlink();
  const deed = link?.canSignIn ? 'change' : 'signIn';

  return (
    <Card className={styles.card}>
      <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')}>{t('card.title')}</h2>
      <div className={styles.cardBody}>
        <dl className={styles.fields}>
          <div className={styles.field}>
            <dt className={cn(styles.fieldLabel, 'mindra-text-xs-regular')}>{t('card.linked')}</dt>
            <dd className={cn(styles.fieldValue, 'mindra-text-sm-medium')}>
              {link ? formatLarkAccount(link, t) : t('card.none')}
            </dd>
          </div>
          <div className={styles.field}>
            <dt className={cn(styles.fieldLabel, 'mindra-text-xs-regular')}>{t('card.user')}</dt>
            <dd className={cn(styles.fieldValue, 'mindra-text-sm-medium')}>{userName}</dd>
          </div>
        </dl>
        {link && !link.canSignIn && isLarkConnected ? (
          <p className={cn(styles.hint, 'mindra-text-xs-regular')}>{t('card.confirmHint')}</p>
        ) : null}
        {isLarkConnected ? null : (
          <Callout title={t('card.notConnected')} tone="warning">
            {t('card.notConnectedAction')}
          </Callout>
        )}
        <div className={styles.actions}>
          {link ? (
            <Button onClick={unlink.ask} variant="outline">
              {t('action.unlink')}
            </Button>
          ) : null}
          <Button disabled={!isLarkConnected} onClick={() => start.ask(undefined)}>
            {t(`action.${deed}`)}
          </Button>
        </div>
      </div>
      <ConfirmPasswordDialog
        {...start.dialog}
        description={t(`password.${deed}.description`)}
        title={t(`password.${deed}.title`)}
      />
      <UnlinkDialog
        confirmLabel={t('action.unlink')}
        isOpen={unlink.isAsking}
        note={t('unlink.note')}
        onCancel={unlink.cancel}
        onConfirm={unlink.confirm}
        question={link ? t('unlink.question', { account: formatLarkOwner(link, t) }) : ''}
      />
      <ConfirmPasswordDialog
        {...unlink.passwordDialog}
        description={t('password.unlink.description')}
        title={t('password.unlink.title')}
      />
      <LarkLinkMessageDialog message={unlink.message} onClose={unlink.dismiss} />
    </Card>
  );
};
