import { getPlanLabel, normalizeTier, type PlanTier } from "./planNames";

/**
 * Everything the balance popup needs to SHOW, computed in one place.
 * The popup shows a percentage of the plan, not raw Brain Units.
 *
 * The backend sends `percent_remaining`, `allowance` and `tier` with the
 * balance. If an older backend does not, we fall back to the Free plan's
 * allowance (100), which is the only case where units and percent match.
 */

export type BrainStatus = "high" | "medium" | "low" | "empty";

export interface BrainDisplay {
  tier: PlanTier;
  planLabel: string;
  /** 0-100, whole number. Any remaining capacity shows at least 1%. */
  percent: number;
  status: BrainStatus;
  headline: string;
  description: string;
  upgradeLabel: string;
}

function toNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : null;
}

export function getBrainPercent(balance: any): number {
  if (!balance) {
    return 0;
  }

  const direct = toNumber(balance.percent_remaining);

  let percent: number;

  if (direct !== null) {
    percent = direct;
  } else {
    const remaining = toNumber(balance.total_balance) ?? 0;
    const allowance = toNumber(balance.allowance) ?? 100;

    percent = allowance > 0 ? (remaining / allowance) * 100 : 0;
  }

  if (percent <= 0) {
    return 0;
  }

  return Math.min(100, Math.max(1, Math.round(percent)));
}

export function getPercentStatus(percent: number): BrainStatus {
  if (percent >= 50) return "high";
  if (percent >= 20) return "medium";
  if (percent >= 5) return "low";

  return "empty";
}

/**
 * "29d 3h" for long waits (a paid plan's 30-day window),
 * "23h 58m 12s" for short ones (the Free plan's 24-hour reset).
 */
export function formatCountdown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(remainingMs / 1000));

  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (days >= 2) {
    return `${days}d ${hours}h`;
  }

  return `${days * 24 + hours}h ${minutes}m ${seconds}s`;
}

const COPY: Record<
  BrainStatus,
  { headline: string; description: string }
> = {
  high: {
    headline: "Brain optimized",
    description: "Your IRA Brain is ready for work.",
  },
  medium: {
    headline: "Brain slowing down",
    description: "Your IRA Brain is starting to use more capacity.",
  },
  low: {
    headline: "Brain running low",
    description: "Upgrade when you're ready for more capacity.",
  },
  empty: {
    headline: "Brain out of capacity",
    description:
      "Wait for your next refill, or upgrade your plan to continue.",
  },
};

export function getBrainDisplay(user: any, balance: any): BrainDisplay {
  // The balance is the freshest source: it already reflects a plan that
  // ended or a new monthly window. The user object can be stale.
  const rawTier =
    balance?.tier ??
    user?.brain_tier ??
    user?.tier ??
    user?.tier_name ??
    user?.subscription_tier ??
    user?.subscription?.tier ??
    user?.current_tier ??
    balance?.plan ??
    balance?.subscription_tier ??
    "FREE";

  const tier = normalizeTier(rawTier);
  const percent = getBrainPercent(balance);
  const status = getPercentStatus(percent);

  return {
    tier,
    planLabel: getPlanLabel(tier),
    percent,
    status,
    headline: COPY[status].headline,
    description: COPY[status].description,
    // Pro is the biggest plan on sale, so there is nothing to upgrade to.
    upgradeLabel: tier === "PRO" ? "Manage plan" : "Upgrade plan",
  };
}