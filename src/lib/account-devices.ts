type SignOutOthers = (options: { scope: "others" }) => Promise<{ error: unknown }>;

export async function signOutOtherDevices(signOut: SignOutOthers): Promise<void> {
  const { error } = await signOut({ scope: "others" });
  if (error) throw error;
}

export function accountDeviceLabel(agent: string): string {
  const device = /iPhone/i.test(agent) ? "iPhone" : /iPad/i.test(agent) ? "iPad"
    : /Android/i.test(agent) ? "Android" : /Windows/i.test(agent) ? "Windows"
    : /Macintosh|Mac OS/i.test(agent) ? "Mac" : /Linux/i.test(agent) ? "Linux" : "";
  const browser = /Edg\//.test(agent) ? "Edge" : /Firefox|FxiOS/.test(agent) ? "Firefox"
    : /Chrome|CriOS/.test(agent) ? "Chrome" : /Safari/.test(agent) ? "Safari" : "";
  return [device, browser].filter(Boolean).join(" — ");
}