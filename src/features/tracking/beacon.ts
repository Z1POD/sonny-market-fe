// Visit tracking, client half. The server records every request on its own; this adds what only the client
// knows (screen size, timezone, language, app surface). Sent once per app load, with the auth header when there
// is a session so the visit is linked to the user. Never blocks or breaks anything.

import { api } from "@/shared/api/client";
import { appSource } from "@/shared/lib/app-source";

let sent = false;

export function sendVisitBeacon() {
  if (sent || typeof window === "undefined") return;
  sent = true;
  const body = {
    app_source: appSource() ?? "web",
    screen_width: Math.round(window.screen?.width || window.innerWidth),
    screen_height: Math.round(window.screen?.height || window.innerHeight),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    language: navigator.language,
    referrer: document.referrer || undefined,
    path: window.location.pathname,
  };
  void api.post("/track/beacon/", { body }).catch(() => {
    /* analytics is best-effort */
  });
}
