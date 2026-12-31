import { useEffect } from 'react';

import { Navigate } from 'react-router';

import { APP_PATHS } from '@/constants';
import { useLoginNotice, useShowRefusal } from '@/features/auth';

import type { IRefusalLink } from '@/features/auth';

interface IRefusedScreenProps {
  /** The sentence of a module that has its own, in place of the common one. */
  title?: string;
  /** A way on shown under the sentence. */
  link?: IRefusalLink;
}

/**
 * In the place of a page the user may not open: leads to the home page, where a dialog says why
 * (FIN-01 mục 6 dòng 11, MSG-CHUNG-01 or the sentence of the module). The address refused leaves no entry, so Back does not meet
 * it again; what the login had to say goes along. It logs nothing itself: whoever renders it does,
 * unless the server refused the page and so has.
 */
export const RefusedScreen = ({ title, link }: IRefusedScreenProps) => {
  const showRefusal = useShowRefusal();
  const loginNotice = useLoginNotice();

  useEffect(() => {
    showRefusal({ title, link });
  }, [showRefusal, title, link]);

  return <Navigate replace state={loginNotice ? { loginNotice } : null} to={APP_PATHS.overview} />;
};
