import { useCallback, useEffect, useRef } from 'react';

/**
 * Tells, when an answer comes at last, whether what asked for it is still on screen. A save goes on
 * after its form was left: it may say that it is done, but must not lead anywhere.
 */
export const useIsMounted = (): (() => boolean) => {
  const isMounted = useRef(false);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  return useCallback(() => isMounted.current, []);
};
