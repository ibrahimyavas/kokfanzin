const PLACEHOLDER_SECRETS = new Set([
  "",
  "local",
  "degistirin",
  "changeme",
  "secret",
  "kok-admin-2026",
  "buraya-en-az-32-karakterlik-rastgele-bir-anahtar-yazin",
]);

const LOCAL_DEV_SESSION_FALLBACK = "kok-fanzin-local-dev-only-session-secret-32chars";
const SAFE_RELATIVE_MEDIA = /^\/(?:uploads\/image|seed)\/[a-zA-Z0-9._-]+$/;

export function isProductionEnv(): boolean {
  return Boolean(process.env.VERCEL || process.env.NODE_ENV === "production");
}

function isUsableSecret(value: string | undefined, minLength: number): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (trimmed.length < minLength) return false;
  return !PLACEHOLDER_SECRETS.has(trimmed.toLowerCase());
}

/**
 * Oturum şifreleme anahtarını döndürür. Üretimde en az 32 karakterlik
 * gerçek bir SESSION_SECRET tanımlı değilse hata fırlatır (fail-closed).
 */
export function getSessionSecret(): string {
  const raw = process.env.SESSION_SECRET?.trim();
  if (raw && isUsableSecret(raw, 32)) return raw;
  if (isProductionEnv()) {
    throw new Error("SESSION_SECRET üretim ortamında en az 32 karakterlik rastgele bir değer olmalıdır.");
  }
  return raw && raw.length >= 32 ? raw : LOCAL_DEV_SESSION_FALLBACK;
}

/**
 * Rate-limit anahtarları için HMAC sırrı. Üretimde SESSION_SECRET veya
 * VISITOR_SALT eksik/örnek değerdeyse sessizce "local" kullanmaz.
 */
export function getRateLimitSecret(): string {
  for (const candidate of [process.env.SESSION_SECRET, process.env.VISITOR_SALT]) {
    const trimmed = candidate?.trim();
    if (trimmed && isUsableSecret(trimmed, 16)) return trimmed;
  }
  if (isProductionEnv()) {
    throw new Error("Üretim ortamında rate-limit için güvenli SESSION_SECRET veya VISITOR_SALT gereklidir.");
  }
  return process.env.SESSION_SECRET?.trim() || process.env.VISITOR_SALT?.trim() || "local";
}

/**
 * Günlük ziyaretçi özeti için HMAC tuzu. Üretimde VISITOR_SALT veya
 * SESSION_SECRET eksik/örnek değerdeyse hata fırlatır.
 */
export function getVisitorSalt(): string {
  for (const candidate of [process.env.VISITOR_SALT, process.env.SESSION_SECRET]) {
    const trimmed = candidate?.trim();
    if (trimmed && isUsableSecret(trimmed, 16)) return trimmed;
  }
  if (isProductionEnv()) {
    throw new Error("Üretim ortamında güvenli VISITOR_SALT veya SESSION_SECRET gereklidir.");
  }
  return process.env.VISITOR_SALT?.trim() || process.env.SESSION_SECRET?.trim() || "local";
}

export function isWeakPasswordPlaceholder(password: string): boolean {
  return PLACEHOLDER_SECRETS.has(password.trim().toLowerCase());
}

/**
 * HTTP/HTTPS bağlantısını doğrular; javascript:, data:, kimlik bilgili URL ve
 * satır sonu karakterlerini reddeder.
 */
export function sanitizeHttpUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048 || /[\r\n\u0000-\u001F\u007F]/.test(trimmed)) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/**
 * Kapak, galeri ve yazar fotoğrafı URL'lerini doğrular.
 * Yeni yüklemeler yalnızca yerel /uploads/image/, /seed/ veya Vercel public Blob
 * alan adından gelebilir; mevcut kayıtların güvenli HTTPS bağlantıları korunur.
 */
export function sanitizeMediaUrl(
  raw: string | null | undefined,
  opts: { previous?: string | null } = {},
): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048 || /[\r\n\u0000-\u001F\u007F]/.test(trimmed)) return null;

  if (SAFE_RELATIVE_MEDIA.test(trimmed) && !trimmed.includes("..")) {
    return trimmed;
  }

  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    if (url.hostname.toLowerCase().endsWith(".public.blob.vercel-storage.com")) {
      return url.toString();
    }
    if (opts.previous && trimmed === opts.previous) {
      return url.toString();
    }
  } catch {
    return null;
  }
  return null;
}

/** E-posta konu/başlık alanlarından satır sonu ve kontrol karakterlerini temizler. */
export function stripHeaderNewlines(value: string, maxLen = 250): string {
  return value.replace(/[\r\n\u0000-\u001F\u007F]+/g, " ").trim().slice(0, maxLen);
}

/** Hatalı yüzdelik kodlamada URIError fırlatmadan URL parçasını çözer. */
export function safeDecodeURIComponent(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

/** E-posta adresini abonelik iptal sayfasında kısmen maskeler (k***@ornek.com). */
export function maskEmail(email: string): string {
  const at = email.indexOf("@");
  if (at <= 0) return "***";
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  const visible = local.length <= 2 ? local[0] : local.slice(0, 2);
  return `${visible}***@${domain}`;
}
