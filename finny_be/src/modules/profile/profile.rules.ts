import { ESessionDevice } from '@finny/shared';

export interface IDevice {
  device: ESessionDevice;
  browser: string | null;
}

// The first match wins: Edge and Opera also call themselves Chrome, and Chrome calls itself Safari.
const BROWSERS: readonly (readonly [RegExp, string])[] = [
  [/Edg(e|A|iOS)?\//, 'Edge'],
  [/OPR\/|Opera/, 'Opera'],
  [/Firefox\/|FxiOS\//, 'Firefox'],
  [/Chrome\/|CriOS\//, 'Chrome'],
  [/Safari\//, 'Safari'],
];

const readKind = (userAgent: string): ESessionDevice => {
  // An Android tablet is an Android without "Mobile".
  if (/iPad|Tablet/i.test(userAgent) || (/Android/i.test(userAgent) && !/Mobi/i.test(userAgent))) {
    return ESessionDevice.Tablet;
  }
  return /Mobi|iPhone|Android/i.test(userAgent) ? ESessionDevice.Phone : ESessionDevice.Computer;
};

/** What the list of sessions calls a device, from what the browser said of itself at login. */
export const readDevice = (userAgent: string | null): IDevice => {
  if (!userAgent) {
    return { device: ESessionDevice.Computer, browser: null };
  }
  const browser = BROWSERS.find(([pattern]) => pattern.test(userAgent))?.[1] ?? null;
  return { device: readKind(userAgent), browser };
};

/** As stored: surrounding spaces dropped, and nothing at all is no phone number. */
export const normalizePhone = (phone: string | null): string | null => phone?.trim() || null;
