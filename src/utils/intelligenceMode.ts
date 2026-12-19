/**
 * Brain mode (default) answers what you ask.
 * Power mode (Plus and Pro) understands you deeper and works ahead.
 *
 * The chosen mode is remembered on this device. The API layer reads it at
 * send time, so every place that sends a message (chat box, first message of
 * a new conversation) uses the same mode without extra plumbing.
 * The backend is the real gatekeeper: Power on a plan without it is refused.
 */

export type IntelligenceMode = "brain" | "power";

export const INTELLIGENCE_MODE_STORAGE_KEY = "ira_intelligence_mode";

export function getStoredIntelligenceMode(): IntelligenceMode {
  if (typeof window === "undefined") {
    return "brain";
  }

  try {
    return window.localStorage.getItem(INTELLIGENCE_MODE_STORAGE_KEY) ===
      "power"
      ? "power"
      : "brain";
  } catch {
    // Storage can be blocked (private browsing). Brain is the safe default.
    return "brain";
  }
}

export function storeIntelligenceMode(mode: IntelligenceMode): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(INTELLIGENCE_MODE_STORAGE_KEY, mode);
  } catch {
    // Ignore: the choice just won't be remembered.
  }
}