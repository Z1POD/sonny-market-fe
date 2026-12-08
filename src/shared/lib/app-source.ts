/** Which client surface this is, for the `X-App-Source` header and the visit beacon. Plain web needs no header. */
export function appSource(): "miniapp" | undefined {
  if (typeof window === "undefined") return undefined;
  const wa = (window as unknown as { Telegram?: { WebApp?: { initData?: string } } }).Telegram?.WebApp;
  return wa?.initData ? "miniapp" : undefined;
}
