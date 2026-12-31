import { stubNavigationType } from '@/test-utils';

import { LARK_TABS_CHANNEL, LARK_VISIT_KEY } from './config';
import { isLarkOpening, keepOneLarkTab, markLarkVisit } from './lark-visit';

const COMPUTER = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/147.0 Lark/7.60';
const PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 Lark/7.60';

const stubReferrer = (value: string): void => {
  vi.spyOn(document, 'referrer', 'get').mockReturnValue(value);
};

const stubDevice = (userAgent: string): void => {
  vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(userAgent);
};

afterEach(() => {
  vi.restoreAllMocks();
  window.sessionStorage.clear();
  window.history.replaceState(null, '', '/');
});

describe('isLarkOpening (FIN-04 "Kiểm lại người mở")', () => {
  it('counts a tab Lark just opened', () => {
    stubNavigationType('navigate');
    expect(isLarkOpening()).toBe(true);
  });

  it.each<NavigationTimingType>(['reload', 'back_forward'])(
    'does not count a page that comes back in its own tab: %s',
    (type) => {
      markLarkVisit();
      stubNavigationType(type);
      expect(isLarkOpening()).toBe(false);
    },
  );

  it('counts a reload in a tab nobody was asked about', () => {
    stubNavigationType('reload');
    expect(isLarkOpening()).toBe(true);
  });

  it('counts an address Lark opens in a tab already in use', () => {
    markLarkVisit();
    stubNavigationType('navigate');
    window.history.replaceState(null, '', '/lark/open/notice-1');
    expect(isLarkOpening()).toBe(true);
  });

  it('does not count the way back from the page of Lark that links an account', () => {
    markLarkVisit();
    stubNavigationType('navigate');
    stubReferrer('https://accounts.larksuite.com/');
    window.history.replaceState(null, '', '/lark-link/return?code=c&state=s');
    expect(isLarkOpening()).toBe(false);
  });

  it('counts that address when no visit came before it in the tab', () => {
    stubNavigationType('navigate');
    window.history.replaceState(null, '', '/lark-link/return?code=c&state=s');
    expect(isLarkOpening()).toBe(true);
  });

  it('does not count a page of Finny opened from another one', () => {
    stubNavigationType('navigate');
    stubReferrer(`${window.location.origin}/partners`);
    expect(isLarkOpening()).toBe(false);
  });
});

describe('keepOneLarkTab', () => {
  const stops: (() => void)[] = [];
  const open = (isOpening: boolean, isBusy = false): void => {
    stops.push(keepOneLarkTab(isOpening, () => isBusy));
  };
  const stubClose = () => vi.spyOn(window, 'close').mockImplementation(() => {});

  /** What other tabs hear, and proof that a message had the time to arrive. */
  const listen = () => {
    const channel = new BroadcastChannel(LARK_TABS_CHANNEL);
    const heard = vi.fn();
    channel.addEventListener('message', heard);
    stops.push(() => channel.close());
    return heard;
  };

  beforeEach(() => stubDevice(COMPUTER));
  afterEach(() => stops.splice(0).forEach((stop) => stop()));

  it('closes the tab of before when a new one opens, and not the new one', async () => {
    const close = stubClose();
    open(true);
    const heard = listen();
    open(true);

    await vi.waitFor(() => expect(heard).toHaveBeenCalledOnce());
    expect(close).toHaveBeenCalledOnce();
  });

  it('keeps a tab where something is being filled in or saved', async () => {
    const close = stubClose();
    open(true, true);
    const heard = listen();
    open(true);

    await vi.waitFor(() => expect(heard).toHaveBeenCalledOnce());
    expect(close).not.toHaveBeenCalled();
  });

  it('closes nothing when a page is only loaded again', async () => {
    const close = stubClose();
    open(true);
    const heard = listen();
    open(false);
    await new Promise((resolve) => {
      setTimeout(resolve, 50);
    });

    expect(heard).not.toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
  });

  it('leaves the tabs of a phone alone', async () => {
    stubDevice(PHONE);
    const heard = listen();
    open(true);
    await new Promise((resolve) => {
      setTimeout(resolve, 50);
    });

    expect(heard).not.toHaveBeenCalled();
  });
});

it('keeps the mark in the storage of the tab', () => {
  markLarkVisit();
  expect(window.sessionStorage.getItem(LARK_VISIT_KEY)).toBe('1');
});
