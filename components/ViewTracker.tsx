"use client";

import { useEffect } from "react";
import { CONSENT_CHANGE_EVENT, readCookiePreference } from "@/lib/cookie-consent";

/** İzin verilen sayfa görüntülemesini sunucuya bildirir (sayfa başına bir kez). */
export default function ViewTracker({ articleId, issueId }: { articleId?: string; issueId?: string }) {
  useEffect(() => {
    let sent = false;

    function track() {
      if (sent || readCookiePreference() !== "accepted") return;
      sent = true;
      const body = JSON.stringify({ path: location.pathname, articleId, issueId, referrer: document.referrer || null });
      if (navigator.sendBeacon) navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }));
      else fetch("/api/track", { method: "POST", body, keepalive: true, headers: { "content-type": "application/json" } });
    }

    window.addEventListener(CONSENT_CHANGE_EVENT, track);
    track();
    return () => window.removeEventListener(CONSENT_CHANGE_EVENT, track);
  }, [articleId, issueId]);
  return null;
}
