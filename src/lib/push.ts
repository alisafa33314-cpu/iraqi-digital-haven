import { create } from "zustand";
import { cloud } from "@/lib/cloud-client";
import { useMyOrderIds } from "@/lib/cart";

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

const ADMIN_PUSH_OFF_KEY = "fpi-admin-push-off";
const deviceKeys = (sub: PushSubscription) => {
  const json = sub.toJSON();
  const p256dh = json.keys?.["p256dh"];
  const auth = json.keys?.["auth"];
  return json.endpoint && p256dh && auth ? { endpoint: json.endpoint, p256dh, auth } : null;
};

/**
 * Call from a click: browsers only show the permission question after a user action.
 * "admin-orders" also marks this device for new-order alerts; the database accepts that from admins only.
 */
export async function enablePush(kind: "store" | "admin-orders" = "store"): Promise<PushResult> {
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
    const keys = deviceKeys(sub);
    if (!keys) return "failed";
    const { data: saved, error } = await cloud.rpc(kind === "admin-orders" ? "admin_register_order_push" : "register_push_subscription", {
      _endpoint: keys.endpoint, _p256dh: keys.p256dh, _auth: keys.auth, _device: navigator.userAgent.slice(0, 300),
    });
    if (error || !saved) { console.error("[push] save failed", error?.message); return "failed"; }
    try {
      localStorage.setItem(PUSH_ON_KEY, "1");
      if (kind === "admin-orders") localStorage.removeItem(ADMIN_PUSH_OFF_KEY);
    } catch { /* Storage is optional. */ }
    return "enabled";
  } catch (e) {
    console.error("[push] enable failed", e);
    return "failed";
  }
}

/** This device's existing notification registration, without asking the browser for anything. */
async function currentDevice() {
  if (!("serviceWorker" in navigator) || typeof Notification === "undefined" || Notification.permission !== "granted") return null;
  const registration = await navigator.serviceWorker.getRegistration("/");
  const sub = await registration?.pushManager.getSubscription();
  return sub ? deviceKeys(sub) : null;
}

/**
 * Links this device to the customer's orders so it gets their stage alerts.
 * The database links only orders the caller owns (account, or the key saved on this device).
 */
export async function linkPushOrders(extraIds: string[] = []): Promise<void> {
  try {
    const device = await currentDevice();
    if (!device) return;
    const { ids, tokens } = useMyOrderIds.getState();
    const all = Array.from(new Set([...ids, ...extraIds])).slice(0, 200);
    if (!all.length) return;
    await cloud.rpc("link_push_orders", { _endpoint: device.endpoint, _ids: all, _tokens: Object.values(tokens || {}) });
  } catch { /* Best effort; alerts for signed-in customers also follow their account. */ }
}

/** Whether this device is registered for the admin's new-order alerts. */
export async function adminOrderPushEnabled(): Promise<boolean> {
  try {
    const device = await currentDevice();
    if (!device) return false;
    const { data } = await cloud.rpc("admin_order_push_enabled", { _endpoint: device.endpoint });
    return data === true;
  } catch { return false; }
}

/**
 * Called when an admin opens the admin panel: a device that already allows store
 * notifications is registered for new-order alerts, unless the admin turned them off here.
 */
export async function syncAdminOrderPush(): Promise<void> {
  try {
    if (window.top !== window.self || localStorage.getItem(ADMIN_PUSH_OFF_KEY) === "1") return;
    const device = await currentDevice();
    if (!device) return;
    await cloud.rpc("admin_register_order_push", {
      _endpoint: device.endpoint, _p256dh: device.p256dh, _auth: device.auth, _device: navigator.userAgent.slice(0, 300),
    });
  } catch { /* Best effort; the button in the admin panel reports failures. */ }
}

/** Stops new-order alerts on this device only; store notifications stay on. */
export async function disableAdminOrderPush(): Promise<boolean> {
  try {
    const device = await currentDevice();
    if (device) {
      const { error } = await cloud.rpc("admin_unregister_order_push", { _endpoint: device.endpoint });
      if (error) return false;
    }
    localStorage.setItem(ADMIN_PUSH_OFF_KEY, "1");
    return true;
  } catch { return false; }
}

export const pushMessage: Record<Exclude<PushResult, "enabled">, string> = {
  denied: "الإشعارات محظورة من المتصفح. فعّلها من إعدادات الموقع بالمتصفح ثم حاول مرة ثانية",
  unsupported: "هذا المتصفح لا يدعم الإشعارات",
  "ios-install-first": "على الآيفون: ثبّت التطبيق على الشاشة الرئيسية أولاً ثم فعّل الإشعارات من داخله",
  "open-in-new-tab": "افتح المتجر بنافذة مستقلة حتى تفعّل الإشعارات",
  failed: "تعذر تفعيل الإشعارات، حاول مرة ثانية",
};
