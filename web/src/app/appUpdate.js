// Tap-the-version update check (homelab-app template lib/appUpdate.ts, as JS). A Home Screen PWA has no
// reload button, so tapping the version asks which web build is published (static/version.json, written
// by vite.config.js and kept out of the service worker's precache); when it differs from the running one,
// it updates the service worker, clears Cache Storage and reloads.
import { useRef, useState } from "react";

export const checkForUpdate = async (current, { onUpdating } = {}) => {
  let latest;
  try {
    const res = await fetch(`/static/version.json?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) throw new Error(String(res.status));
    latest = (await res.json()).version;
  } catch {
    return { status: "offline" };
  }
  if (!latest || latest === current) return { status: "current", latest };

  onUpdating?.(latest);
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    await reg?.update();
    reg?.waiting?.postMessage({ type: "SKIP_WAITING" });
    if ("caches" in window) await Promise.all((await caches.keys()).map((k) => caches.delete(k)));
  } catch {
    /* reload anyway */
  }
  setTimeout(() => window.location.reload(), 300);
  return { status: "updating", latest };
};

/** [label, onClick] for a version label that checks for a new version when tapped */
export const useVersionTap = () => {
  const version = __APP_VERSION__;
  const [label, setLabel] = useState(`v${version}`);
  const busy = useRef(false);
  const onClick = async () => {
    if (busy.current) return;
    busy.current = true;
    setLabel("Checking…");
    const r = await checkForUpdate(version, { onUpdating: (v) => setLabel(`Updating to v${v}…`) });
    if (r.status === "updating") return;
    setLabel(r.status === "current" ? "Up to date" : "Offline");
    setTimeout(() => {
      setLabel(`v${version}`);
      busy.current = false;
    }, 2000);
  };
  return [label, onClick];
};
