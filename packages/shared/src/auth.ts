/** Password length the API accepts. */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;

/** Returned by login, register and refresh. */
export interface ITokenPair {
  accessToken: string;
  refreshToken: string;
}

/**
 * The form an email address is stored and looked up in. Apply it wherever an address enters the
 * system; code past that point assumes it has been applied.
 */
export const normalizeEmail = (email: string): string => email.trim().toLowerCase();
