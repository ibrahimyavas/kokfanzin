"use client";

import { useEffect } from "react";

/** Sayfa görüntülemesini sunucuya bildirir (sayfa başına bir kez). */
export default function ViewTracker({ articleId, issueId }: { articleId?: string; issueId?: string }) {
  useEffect(() => {
    const body = JSON.stringify({ path: location.pathname, articleId, issueId, referrer: document.referrer || null });
    if (navigator.sendBeacon) navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }));
    else fetch("/api/track", { method: "POST", body, keepalive: true, headers: { "content-type": "application/json" } });
  }, [articleId, issueId]);
  return null;
}
