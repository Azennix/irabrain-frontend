/**
 * One place for plan names.
 *
 * The backend now uses FREE / PLUS / PRO (MAX, TEAMS and BUSINESS exist but
 * are not launched). Old values such as STARTER or "BRAIN MINI" can still
 * appear in a cached user object or an old response, so every name goes
 * through normalizeTier() before it is shown or compared.
 */

export type PlanTier =
  | "FREE"
  | "PLUS"
  | "PRO"
  | "MAX"
  | "TEAMS"
  | "BUSINESS";

const ORDER: readonly PlanTier[] = [
  "FREE",
  "PLUS",
  "PRO",
  "MAX",
  "TEAMS",
  "BUSINESS",
];

const LEGACY_TIERS: Record<string, PlanTier> = {
  STARTER: "PLUS",
  BRAIN_MINI: "PRO",
  BRAIN_ORION: "MAX",
  THALAMUS: "TEAMS",
  HIPPOCAMPUS: "BUSINESS",
};

/** Plans a customer can actually buy today. */
export const LIVE_PLANS: readonly PlanTier[] = ["FREE", "PLUS", "PRO"];

export function normalizeTier(raw?: unknown): PlanTier {
  const key = String(raw ?? "FREE")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");

  if (key in LEGACY_TIERS) {
    return LEGACY_TIERS[key];
  }

  return (ORDER as readonly string[]).includes(key)
    ? (key as PlanTier)
    : "FREE";
}

/** 0 = Free, 1 = Plus, 2 = Pro ... higher = bigger plan. */
export function planRank(raw?: unknown): number {
  return ORDER.indexOf(normalizeTier(raw));
}

/** "PLUS" -> "Plus" */
export function getPlanLabel(raw?: unknown): string {
  const tier = normalizeTier(raw);

  return tier.charAt(0) + tier.slice(1).toLowerCase();
}