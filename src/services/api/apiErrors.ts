import { getPlanLabel } from "@/utils/planNames";
import { UPGRADE_HINT } from "@/utils/upgradePrompts";

/**
 * Customer-facing wording for backend errors. Moved out of brainApi.ts so
 * the normal request path and the streaming path use the same sentences.
 */

interface ErrorDetail {
  code?: unknown;
  message?: unknown;
  required_tier?: unknown;
}

export function describeApiCode(
  code: string,
  data: ErrorDetail = {}
): string | null {
  switch (code) {
    case "CAPABILITY_NOT_INCLUDED": {
      const tier =
        typeof data.required_tier === "string"
          ? data.required_tier
          : null;

      return tier
        ? `This task needs a capability that isn't included in your current plan. ${getPlanLabel(
            tier
          )} unlocks it. ${UPGRADE_HINT} to learn more.`
        : `This task needs a capability that isn't included in your current plan. ${UPGRADE_HINT} to find the right one.`;
    }

    case "CONTEXT_LIMIT_EXCEEDED":
      return `This task needs more context capacity than your current plan supports. ${UPGRADE_HINT} to find a suitable plan.`;

    case "COMPLEXITY_LIMIT_EXCEEDED":
      return `This task needs more reasoning capability than your current plan supports. ${UPGRADE_HINT} to find a suitable plan.`;

    case "MODE_NOT_AVAILABLE":
      return `Power mode is available on the Plus and Pro plans. ${UPGRADE_HINT} to unlock it.`;

    case "TIER_NOT_AVAILABLE":
      return "This plan is not available yet.";

    case "INSUFFICIENT_BRAIN_UNITS":
      return `Your Brain capacity is used up for now. It refills at your next reset, or you can upgrade your plan. ${UPGRADE_HINT}.`;

    case "UNAUTHENTICATED":
      return "Your session has expired. Please sign in again to continue.";

    default:
      return null;
  }
}

export function getUserFriendlyError(
  status: number,
  detail?: unknown
): string {
  let message = "";

  if (typeof detail === "string") {
    message = detail;
  } else if (typeof detail === "object" && detail !== null) {
    const data = detail as ErrorDetail;

    const code = typeof data.code === "string" ? data.code : "";
    message = typeof data.message === "string" ? data.message : "";

    const described = code ? describeApiCode(code, data) : null;

    if (described) {
      return described;
    }
  }

  if (status === 401) {
    return "Your session has expired. Please sign in again to continue.";
  }

  if (status === 403) {
    return "This task isn't permitted with your current access. Please review your plan and permissions.";
  }

  if (status === 402) {
    return `Your Brain capacity may be used up for now. It refills at your next reset, or you can upgrade your plan. ${UPGRADE_HINT}.`;
  }

  if (status === 429) {
    return "You've reached a temporary usage limit. Please wait a moment and try again.";
  }

  if (status >= 500) {
    return "I'm having trouble processing your request right now. Please try again shortly.";
  }

  if (message.toLowerCase().includes("unsupported")) {
    return "I couldn't process this request because the requested format or capability isn't supported.";
  }

  return "Something went wrong while processing your request. Please try again.";
}

/**
 * The stream's `error` event now carries a `code`. Known codes get the same
 * friendly sentence as a normal request; the code stays on the error so the
 * screen can react (for example, switch Power mode back to Brain).
 */
export function buildStreamError(
  code: unknown,
  message: unknown
): Error & { code?: string } {
  const codeText = typeof code === "string" ? code : "";

  const fallback =
    typeof message === "string" && message.trim()
      ? message
      : "IRA couldn't finish the response. Please try again.";

  const described = codeText
    ? describeApiCode(codeText, { code: codeText, message })
    : null;

  const error = new Error(described ?? fallback) as Error & {
    code?: string;
  };

  if (codeText) {
    error.code = codeText;
  }

  return error;
}