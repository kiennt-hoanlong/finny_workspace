import { LARK_CODE_TIMEOUT_MS, LARK_SDK_URL } from './config';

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

/** `null`: the person refused, or Lark gave no code. */
const askForCode = async (appId: string): Promise<string | null> => {
  const sdk = await loadSdk();
  if (!sdk) return null;
  return new Promise((resolve) => {
    sdk.requestAccess({
      appID: appId,
      scopeList: [],
      success: ({ code }) => resolve(code ?? null),
      fail: () => resolve(null),
    });
  });
};

/**
 * Asks Lark for the one-time code that tells the server who has this page open (FIN-04 UC-04,
 * step 2). The first time, Lark asks the person to allow it. `null` when they refuse, when Lark
 * has no answer, or after `LARK_CODE_TIMEOUT_MS`: the login screen then shows (A2).
 */
export const requestLarkCode = async (appId: string): Promise<string | null> =>
  Promise.race([
    askForCode(appId),
    new Promise<null>((resolve) => {
      window.setTimeout(() => resolve(null), LARK_CODE_TIMEOUT_MS);
    }),
  ]);
