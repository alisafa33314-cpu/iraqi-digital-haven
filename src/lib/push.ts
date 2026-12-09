import { create } from "zustand";
import { cloud } from "@/lib/cloud-client";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

/** Holds the browser's install offer (Android / desktop) until the visitor asks for it. */
export const useInstall = create<{ event: InstallEvent | null; installed: boolean }>(() => ({ event: null, installed: false }));

export function initInstallCapture() {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    useInstall.setState({ event: e as InstallEvent });
  });
  window.addEventListener("appinstalled", () => useInstall.setState({ event: null, installed: true }));
  if (isStandalone()) useInstall.setState({ installed: true });
}

export const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

export const isIos = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export type InstallResult = "installed" | "dismissed" | "ios" | "manual";

export async function installApp(): Promise<InstallResult> {
  const { event } = useInstall.getState();
  if (event) {
    await event.prompt();
    const { outcome } = await event.userChoice;
    useInstall.setState({ event: null });
    return outcome === "accepted" ? "installed" : "dismissed";
  }
  return isIos() ? "ios" : "manual";
}

export type PushResult = "enabled" | "denied" | "unsupported" | "ios-install-first" | "open-in-new-tab" | "failed";

const toBytes = (b64url: string) => {
  const b64 = b64url.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(b64url.length / 4) * 4, "=");
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
};

const PUSH_ON_KEY = "fpi-push-on";
/** True once this device has been registered for store notifications. */
export const pushEnabled = () => {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return false;
  try { return localStorage.getItem(PUSH_ON_KEY) === "1"; } catch { return false; }
};

/** Call from a click: browsers only show the permission question after a user action. */
export async function enablePush(): Promise<PushResult> {
  if (window.top !== window.self) return "open-in-new-tab";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || typeof Notification === "undefined") {
    return isIos() && !isStandalone() ? "ios-install-first" : "unsupported";
  }
  try {
    const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
    if (permission !== "granted") return "denied";
    const registration = await navigator.serviceWorker.register("/push-sw.js", { scope: "/" });
    await navigator.serviceWorker.ready;
    // Straight to the store database, so it works on every host the store runs on.
    const { data: publicKey, error: keyError } = await cloud.rpc("push_public_key");
    if (keyError || !publicKey) { console.error("[push] key unavailable"); return "failed"; }
    const sub =
      (await registration.pushManager.getSubscription()) ??
      (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(publicKey) }));
    const json = sub.toJSON();
    const p256dh = json.keys?.["p256dh"];
    const auth = json.keys?.["auth"];
    if (!json.endpoint || !p256dh || !auth) return "failed";
    const { data: saved, error } = await cloud.rpc("register_push_subscription", {
      _endpoint: json.endpoint, _p256dh: p256dh, _auth: auth, _device: navigator.userAgent.slice(0, 300),
    });
    if (error || !saved) { console.error("[push] save failed", error?.message); return "failed"; }
    try { localStorage.setItem(PUSH_ON_KEY, "1"); } catch { /* Storage is optional. */ }
    return "enabled";
  } catch (e) {
    console.error("[push] enable failed", e);
    return "failed";
  }
}

export const pushMessage: Record<Exclude<PushResult, "enabled">, string> = {
  denied: "الإشعارات محظورة من المتصفح. فعّلها من إعدادات الموقع بالمتصفح ثم حاول مرة ثانية",
  unsupported: "هذا المتصفح لا يدعم الإشعارات",
  "ios-install-first": "على الآيفون: ثبّت التطبيق على الشاشة الرئيسية أولاً ثم فعّل الإشعارات من داخله",
  "open-in-new-tab": "افتح المتجر بنافذة مستقلة حتى تفعّل الإشعارات",
  failed: "تعذر تفعيل الإشعارات، حاول مرة ثانية",
};
