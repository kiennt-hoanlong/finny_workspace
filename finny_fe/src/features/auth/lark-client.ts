import { LARK_ASK_PATH, LARK_CODE_TIMEOUT_MS, LARK_SDK_URL } from './config';

/** What the script of Lark puts on the window: the one call this app makes. */
interface ILarkSdk {
  requestAccess: (options: {
    appID: string;
    scopeList: string[];
    success: (result: { code?: string }) => void;
    fail: (error: unknown) => void;
  }) => void;
}

const readSdk = (): ILarkSdk | undefined => (window as Window & { tt?: ILarkSdk }).tt;

/** Whether this page runs inside Lark, on a computer or a phone: Lark names itself to the page. */
export const isInsideLark = (): boolean => /\bLark\//.test(window.navigator.userAgent);

/** The script of Lark, loaded once; `undefined` when it could not be loaded. */
const loadSdk = async (): Promise<ILarkSdk | undefined> => {
  const loaded = readSdk();
  if (loaded) return loaded;
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = LARK_SDK_URL;
    script.async = true;
    script.addEventListener('load', () => resolve(readSdk()));
    script.addEventListener('error', () => resolve(undefined));
    document.head.append(script);
  });
};

/**
 * Shows `LARK_ASK_PATH` as the address of the page, without loading or leading anywhere, and gives
 * back what puts the address of before in its place again. The router is not told: the page it shows
 * stays the same. An address someone else set meanwhile is left alone.
 */
const showAskPath = (): (() => void) => {
  const { pathname, search, hash } = window.location;
  if (pathname === LARK_ASK_PATH) return () => {};
  const { state } = window.history;
  // The method of the browser itself: the URL state of the lists listens to the one on `history`.
  const replaceState = History.prototype.replaceState.bind(window.history);
  replaceState(state, '', LARK_ASK_PATH);
  return () => {
    if (window.location.pathname === LARK_ASK_PATH) {
      replaceState(state, '', `${pathname}${search}${hash}`);
    }
  };
};

/** `null`: the person refused, or Lark gave no code. */
const askForCode = async (sdk: ILarkSdk, appId: string): Promise<string | null> =>
  new Promise((resolve) => {
    sdk.requestAccess({
      appID: appId,
      scopeList: [],
      success: ({ code }) => resolve(code ?? null),
      fail: () => resolve(null),
    });
  });

/**
 * Asks Lark for the one-time code that tells the server who has this page open (FIN-04 UC-04,
 * step 2). The first time, Lark asks the person to allow it. `null` when they refuse, when Lark
 * has no answer, or after `LARK_CODE_TIMEOUT_MS`: the login screen then shows (A2).
 */
export const requestLarkCode = async (appId: string): Promise<string | null> => {
  const timeout = new Promise<null>((resolve) => {
    window.setTimeout(() => resolve(null), LARK_CODE_TIMEOUT_MS);
  });
  const sdk = await Promise.race([loadSdk(), timeout]);
  if (!sdk) return null;
  const restoreAddress = showAskPath();
  try {
    return await Promise.race([askForCode(sdk, appId), timeout]);
  } finally {
    restoreAddress();
  }
};
