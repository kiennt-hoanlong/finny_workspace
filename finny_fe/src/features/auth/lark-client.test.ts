import { LARK_CODE_TIMEOUT_MS } from './config';
import { requestLarkCode } from './lark-client';

interface IAccessRequest {
  appID: string;
  success: (result: { code?: string }) => void;
  fail: (error: unknown) => void;
}

const NOTICE = '/lark/open/notice-1?from=p2p_card_button#top';
const STATE = { key: 'entry-1' };

const readAddress = (): string => {
  const { pathname, search, hash } = window.location;
  return `${pathname}${search}${hash}`;
};

/** The script of Lark, already on the page; `answer` runs at the moment Lark is asked. */
const stubLark = (answer: (request: IAccessRequest) => void) => {
  const requestAccess = vi.fn(answer);
  vi.stubGlobal('tt', { requestAccess });
  return requestAccess;
};

describe('requestLarkCode (FIN-04 UC-04, step 2)', () => {
  beforeEach(() => {
    window.history.replaceState(STATE, '', NOTICE);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    window.history.replaceState(null, '', '/');
  });

  it('asks at the home address, the one Lark knows, then gives the page its own back', async () => {
    const askedAt: string[] = [];
    stubLark(({ success }) => {
      askedAt.push(readAddress());
      success({ code: 'code-1' });
    });

    expect(await requestLarkCode('cli_app')).toBe('code-1');
    expect(askedAt).toEqual(['/']);
    expect(readAddress()).toBe(NOTICE);
    expect(window.history.state).toEqual(STATE);
  });

  it('gives the page its address back when Lark refuses', async () => {
    stubLark(({ fail }) => fail(new Error('Failed to authorize')));

    expect(await requestLarkCode('cli_app')).toBeNull();
    expect(readAddress()).toBe(NOTICE);
  });

  it('gives the page its address back when Lark never answers', async () => {
    vi.useFakeTimers();
    stubLark(() => {});

    const code = requestLarkCode('cli_app');
    await vi.advanceTimersByTimeAsync(LARK_CODE_TIMEOUT_MS);

    expect(await code).toBeNull();
    expect(readAddress()).toBe(NOTICE);
  });

  it('leaves an address set while Lark was asked', async () => {
    stubLark(({ success }) => {
      window.history.replaceState(null, '', '/login');
      success({ code: 'code-1' });
    });

    await requestLarkCode('cli_app');
    expect(readAddress()).toBe('/login');
  });

  it('keeps the search of the home page', async () => {
    window.history.replaceState(null, '', '/?tab=1');
    const askedAt: string[] = [];
    stubLark(({ success }) => {
      askedAt.push(readAddress());
      success({ code: 'code-1' });
    });

    await requestLarkCode('cli_app');
    expect(askedAt).toEqual(['/?tab=1']);
    expect(readAddress()).toBe('/?tab=1');
  });
});
