/**
 * Error messages that should offer an "Upgrade plan" button end with
 * UPGRADE_HINT. IRAConversation checks for it with needsUpgradeButton().
 * Keep both in this one file so the wording and the check can never drift.
 */

export const UPGRADE_HINT = "Explore your plan options";

// Older saved conversations may still contain the previous wording.
const MARKERS = [
  UPGRADE_HINT,
  "Explore your Brain Recharge options",
  "Explore Brain Recharge options",
  "Your Brain balance isn't sufficient to complete this task.",
];

export function needsUpgradeButton(
  content: string | null | undefined
): boolean {
  if (!content) {
    return false;
  }

  return MARKERS.some((marker) => content.includes(marker));
}