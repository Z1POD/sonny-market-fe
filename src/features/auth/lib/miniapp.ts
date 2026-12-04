// src/features/auth/lib/miniapp.ts

const env =
  (typeof import.meta !== "undefined" &&
    (import.meta as { env?: Record<string, string | undefined> }).env) ||
  {};

export const MINIAPP_HANDLE: string | null = env.VITE_MINIAPP_HANDLE || null;

/** Full https://t.me/... URL, whether the env var holds a bare handle or a full URL. */
export function getMiniAppUrl(): string | null {
  if (!MINIAPP_HANDLE) return null;
  return MINIAPP_HANDLE.startsWith("http")
    ? MINIAPP_HANDLE
    : `https://t.me/${MINIAPP_HANDLE.replace(/^@/, "")}`;
}

/**
 * Deep link that opens the Mini App straight on something: `https://t.me/<handle>?startapp=<start_param>`
 * (Telegram hands the value back as `initDataUnsafe.start_param`, parsed by lib/telegram-start-param.ts).
 * Null when VITE_MINIAPP_HANDLE is not configured.
 */
export function getMiniAppDeepLink(startParam: string): string | null {
  const base = getMiniAppUrl();
  return base ? `${base}?startapp=${encodeURIComponent(startParam)}` : null;
}
