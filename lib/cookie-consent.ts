export const CONSENT_COOKIE = "kok_cookie_consent";
export const CONSENT_CHANGE_EVENT = "kok:cookie-consent-changed";
const CONSENT_MAX_AGE = 180 * 24 * 60 * 60;

export type CookiePreference = "accepted" | "rejected";

export function readCookiePreference(): CookiePreference | null {
  try {
    const prefix = `${CONSENT_COOKIE}=`;
    const entry = document.cookie.split(";").map((cookie) => cookie.trim()).find((cookie) => cookie.startsWith(prefix));
    const value = entry?.slice(prefix.length);
    return value === "accepted" || value === "rejected" ? value : null;
  } catch {
    return null;
  }
}

export function saveCookiePreference(preference: CookiePreference) {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  try {
    document.cookie = `${CONSENT_COOKIE}=${preference}; Path=/; Max-Age=${CONSENT_MAX_AGE}; SameSite=Lax${secure}`;
  } catch {
    // Çerezler engellenmişse ziyaret sayımı kapalı kalır.
  }
  window.dispatchEvent(new Event(CONSENT_CHANGE_EVENT));
}
