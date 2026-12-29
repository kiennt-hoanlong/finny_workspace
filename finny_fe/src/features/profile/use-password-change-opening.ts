import { useEffect, useState } from 'react';

import { NavigationType, useLocation, useNavigate, useNavigationType } from 'react-router';

import { PROFILE_PATH, useLoginNotice } from '@/features/auth';

import { passwordChangeStateSchema } from './schemas';

/**
 * Whether the change of password is open over the profile. A navigation may ask for it, once: the
 * browser keeps the state of a page over a reload, Back and Forward, so what asked is taken out of
 * it at once, and the notice of a login stays. Back and Forward close it, also when the page they
 * lead to is the profile again, which `LeaveGuard` lets through: something typed in it then keeps it open.
 */
export const usePasswordChangeOpening = () => {
  const { state, key } = useLocation();
  const navigationType = useNavigationType();
  const isAsked = passwordChangeStateSchema.safeParse(state).success;
  const [isOpen, setIsOpen] = useState(isAsked);
  const [shownKey, setShownKey] = useState(key);
  /** Something is typed in the dialog, as it says itself. */
  const [isTyped, setIsTyped] = useState(false);
  if (key !== shownKey) {
    setShownKey(key);
    if (navigationType === NavigationType.Pop && !isTyped) setIsOpen(false);
  }
  const loginNotice = useLoginNotice();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAsked) return;
    void navigate(PROFILE_PATH, { replace: true, state: loginNotice ? { loginNotice } : null });
  }, [isAsked, loginNotice, navigate]);

  return { isOpen, setIsTyped, open: () => setIsOpen(true), close: () => setIsOpen(false) };
};
