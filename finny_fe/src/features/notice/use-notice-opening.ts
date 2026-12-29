import { useEffect, useRef } from 'react';

import { ENoticeOpening } from '@finny/shared';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { APP_PATHS } from '@/constants';
import { getSafeRedirectPath, useSwitchCompanyMutation } from '@/features/auth';
import { useToast } from '@mindra-ui';

import { noticeOpeningOptions } from './queries';

/**
 * A press of "Mở trong Finny" (FIN-04 "Mở bản ghi từ thông báo"). When the server names a record,
 * the page goes there, first moving to the company the record is seen in and saying so. Otherwise
 * the answer stays for the page to show: no right to see it (E7), or the record is gone (E8).
 */
export const useNoticeOpening = (noticeId: string) => {
  const { t } = useTranslation('notice');
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { mutateAsync: switchCompany, error: switchError } = useSwitchCompanyMutation();
  const { data, error, dataUpdatedAt, refetch } = useQuery(noticeOpeningOptions(noticeId));

  // Each answer leads on once, whatever renders the page again meanwhile.
  const followedAt = useRef(0);
  useEffect(() => {
    if (data?.result !== ENoticeOpening.Open || followedAt.current === dataUpdatedAt) return;
    followedAt.current = dataUpdatedAt;
    const { switchTo } = data;
    const target = getSafeRedirectPath(data.path, APP_PATHS.overview);
    const follow = async (): Promise<void> => {
      if (switchTo) {
        await switchCompany(switchTo.id);
        showToast(t('opening.switched', { company: switchTo.name }));
      }
      await navigate(target, { replace: true });
    };
    // A switch refused is told through `switchError`.
    follow().catch(() => undefined);
  }, [data, dataUpdatedAt, navigate, showToast, switchCompany, t]);

  return {
    /** What to show in place of the record; `null` while the page is led on. */
    blocked: data && data.result !== ENoticeOpening.Open ? data : null,
    error: error ?? switchError,
    retry: (): void => {
      void refetch();
    },
  };
};
