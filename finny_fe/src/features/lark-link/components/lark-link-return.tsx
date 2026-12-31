import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate, useSearchParams } from 'react-router';

import { useToast } from '@mindra-ui';

import { LARK_LINK_PATH, LARK_RETURN_CODE_PARAM, LARK_RETURN_STATE_PARAM } from '../config';
import { composeLinkRefusal } from '../format';
import { useConfirmLarkLinkMutation, useLarkCandidateQuery } from '../hooks';
import { LarkLinkMessageDialog } from './lark-link-message-dialog';
import { LinkConfirmDialog } from './link-confirm-dialog';

import type { ILarkLinkReturn } from '@finny/shared';

/** The round that came back with a code: the server checks it, then the person confirms. */
const LarkLinkRound = ({ input, onDone }: { input: ILarkLinkReturn; onDone: () => void }) => {
  const { t } = useTranslation('larkLink');
  const { t: tCommon } = useTranslation('common');
  const { showToast } = useToast();
  const candidate = useLarkCandidateQuery(input);
  const confirm = useConfirmLarkLinkMutation();
  const error = candidate.error ?? confirm.error;

  return (
    <>
      <LinkConfirmDialog
        candidate={error ? null : (candidate.data ?? null)}
        isPending={confirm.isPending}
        onCancel={onDone}
        onConfirm={() => {
          if (!candidate.data) return;
          confirm.mutate(candidate.data.token, {
            onSuccess: () => {
              showToast(t('done.linked'));
              onDone();
            },
          });
        }}
      />
      <LarkLinkMessageDialog
        message={error ? composeLinkRefusal(error, t, tCommon) : null}
        onClose={onDone}
      />
    </>
  );
};

/**
 * Where Lark sends the person back (FIN-04 UC-03, steps 4 to 6), over the linking screen. Without
 * a code the person cancelled on the page of Lark: nothing is saved and nothing is said (A1). Every
 * way out leads to the linking screen, off this address, whose code works once.
 */
export const LarkLinkReturn = () => {
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const code = search.get(LARK_RETURN_CODE_PARAM);
  const state = search.get(LARK_RETURN_STATE_PARAM);

  if (!code || !state) return <Navigate replace to={LARK_LINK_PATH} />;
  return (
    <LarkLinkRound
      input={{ code, state }}
      onDone={() => {
        void navigate(LARK_LINK_PATH, { replace: true });
      }}
    />
  );
};
