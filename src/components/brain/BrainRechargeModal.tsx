"use client";

import { Check, X } from "lucide-react";
import { useState } from "react";
import { useRazorpay } from "react-razorpay";
import { useAuth } from "@/lib/auth/AuthProvider";
import {
  createPaymentOrder,
  verifyPayment,
} from "@/services/api/paymentApi";
import { normalizeTier, planRank } from "@/utils/planNames";

interface BrainRechargeModalProps {
  open: boolean;
  onClose: () => void;
  onPaymentSuccess?: () => void | Promise<void>;
  /** The plan the user is on right now. Defaults to Free. */
  currentTier?: string | null;
}

type SellablePlan = "FREE" | "PLUS" | "PRO";

interface BrainPlan {
  name: SellablePlan;
  title: string;
  label: string;
  description: string;
  price: number;
  capacity: string;
  features: string[];
  recommended?: boolean;
}

// Prices must match PAID_TIER_PRICES in api/payment_routes.py.
const PLANS: BrainPlan[] = [
  {
    name: "FREE",
    title: "Free",
    label: "Everyday AI",
    description:
      "A personal AI foundation for everyday questions, learning, and planning.",
    price: 0,
    capacity: "100 Brain Units / day",
    features: [
      "Unlimited memory",
      "Everyday conversations",
      "Reasoning and analysis",
      "Calculator and image search",
    ],
  },
  {
    name: "PLUS",
    title: "Plus",
    label: "Think Further",
    description:
      "More room for everyday work, with live web search and Power mode.",
    price: 49,
    capacity: "500 Brain Units / month",
    features: [
      "Everything in Free",
      "Live web search",
      "Power mode: IRA that understands you deeper",
      "Higher monthly capacity",
    ],
  },
  {
    name: "PRO",
    title: "Pro",
    label: "Understand More",
    description:
      "Explore documents and larger amounts of context, with Power mode.",
    price: 99,
    capacity: "1,200 Brain Units / month",
    features: [
      "Everything in Plus",
      "Document analysis",
      "Large-context tasks",
      "Highest monthly capacity",
    ],
    recommended: true,
  },
];

const ACCENT = "#4285F4";

// Backend refusals that carry a message written for the customer.
const FRIENDLY_CODES = new Set([
  "TIER_NOT_AVAILABLE",
  "DOWNGRADE_NOT_ALLOWED",
  "UNSUPPORTED_TIER",
]);

function getFriendlyError(error: unknown, fallback: string): string {
  const e = error as any;

  const message: unknown =
    e?.detail?.message ??
    e?.response?.data?.detail?.message ??
    e?.data?.detail?.message ??
    e?.message;

  const code: unknown =
    e?.code ?? e?.detail?.code ?? e?.response?.data?.detail?.code;

  if (
    typeof message === "string" &&
    message.trim() &&
    (FRIENDLY_CODES.has(String(code)) || e?.status === 400)
  ) {
    return message;
  }

  return fallback;
}

type PlanState = "current" | "upgrade" | "extend" | "lower" | "free";

export default function BrainRechargeModal({
  open,
  onClose,
  onPaymentSuccess,
  currentTier,
}: BrainRechargeModalProps) {
  const [selected, setSelected] = useState<SellablePlan | null>(null);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  const { token } = useAuth();
  const { Razorpay } = useRazorpay();

  const current = normalizeTier(currentTier);
  const currentRank = planRank(current);

  function stateOf(plan: BrainPlan): PlanState {
    if (plan.name === "FREE") {
      return current === "FREE" ? "current" : "free";
    }

    const rank = planRank(plan.name);

    if (rank > currentRank) return "upgrade";
    if (rank === currentRank) return "extend";

    return "lower";
  }

  const selectedPlan = PLANS.find((plan) => plan.name === selected);
  const selectedState = selectedPlan ? stateOf(selectedPlan) : null;

  const handleClose = () => {
    if (paymentLoading) return;

    setSelected(null);
    setPaymentError(null);
    onClose();
  };

  const handleContinue = async () => {
    if (!selectedPlan || selectedPlan.name === "FREE") return;
    if (selectedState === "lower") return;
    if (paymentLoading) return;

    if (!token) {
      setPaymentError("Please sign in to continue.");
      return;
    }

    if (!Razorpay) {
      setPaymentError("Payment system is not ready yet.");
      return;
    }

    const razorpayKey = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;

    if (!razorpayKey) {
      setPaymentError("Payment configuration is unavailable.");
      return;
    }

    try {
      setPaymentLoading(true);
      setPaymentError(null);

      const paymentTierMap: Record<
  "PLUS" | "PRO",
  Parameters<typeof createPaymentOrder>[1]
> = {
  PLUS: "STARTER",
  PRO: "BRAIN_MINI",
};

const order = await createPaymentOrder(
  token,
  paymentTierMap[selectedPlan.name]
);

      const razorpay = new Razorpay({
        key: razorpayKey,
        amount: Number(order.amount) * 100,
        currency: "INR",
        name: "IRABRAIN",
        description: `${selectedPlan.title} plan`,
        order_id: order.provider_order_id,

        handler: async (response) => {
          try {
            await verifyPayment(token, {
              payment_id: order.payment_id,
              provider_payment_id: response.razorpay_payment_id,
              signature: response.razorpay_signature,
            });

            await onPaymentSuccess?.();

            setSelected(null);
            setPaymentError(null);
            onClose();
          } catch (error) {
            console.error("Payment verification failed:", error);

            setPaymentError(
              "We couldn't confirm your payment. Please contact support before trying again."
            );
          } finally {
            setPaymentLoading(false);
          }
        },

        modal: {
          ondismiss: () => {
            setPaymentLoading(false);
          },
        },
      });

      razorpay.open();
    } catch (error) {
      console.error("Failed to start Razorpay Checkout:", error);

      // A refused purchase (plan not available, downgrade) is explained;
      // anything else gets the generic message.
      setPaymentError(
        getFriendlyError(
          error,
          "Unable to start payment. Please try again."
        )
      );

      setPaymentLoading(false);
    }
  };

  if (!open) return null;

  const actionLabel = (plan: BrainPlan, state: PlanState): string => {
    if (state === "extend") return `Add 30 days · ₹${plan.price} →`;
    if (currentRank === 0) return `Continue · ₹${plan.price} →`;

    return `Upgrade · ₹${plan.price} →`;
  };

  return (
    <div
      className="
        fixed inset-0 z-[100]
        flex items-center justify-center
        bg-black/75
        px-3 py-4
        backdrop-blur-md
        sm:px-5 sm:py-6
      "
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          handleClose();
        }
      }}
    >
      <div
        className="
          relative flex w-full max-w-5xl flex-col
          overflow-hidden
          rounded-2xl
          border border-[var(--border)]
          bg-[var(--surface)]
          shadow-2xl
          max-h-[94vh]
        "
      >
        {/* Close */}
        <button
          type="button"
          aria-label="Close plans window"
          onClick={handleClose}
          disabled={paymentLoading}
          className="
            absolute right-4 top-4 z-20
            flex h-8 w-8 items-center justify-center
            rounded-full
            text-[var(--muted)]
            transition
            hover:bg-[var(--surface-hover)]
            hover:text-[var(--foreground)]
            disabled:opacity-40
          "
        >
          <X size={17} strokeWidth={1.5} />
        </button>

        <div className="min-h-0 overflow-y-auto">
          {/* Header */}
          <header className="px-5 pb-6 pt-7 text-center sm:px-8 sm:pt-9">
            <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-[var(--muted)]">
              IRABRAIN
            </p>

            <h2 className="mt-2 text-2xl font-medium tracking-tight text-[var(--foreground)] sm:text-3xl">
              Choose your plan.
            </h2>

            <p className="mx-auto mt-2 max-w-xl text-sm leading-5 text-[var(--muted)]">
              One AI. Three plans. Memory is always free and unlimited.
            </p>
          </header>

          {/* Plans */}
          <section
            aria-label="Available plans"
            className="
              grid grid-cols-1 gap-3
              px-4 pb-5
              sm:px-6
              md:grid-cols-3
            "
          >
            {PLANS.map((plan) => {
              const state = stateOf(plan);
              const isSelected = selected === plan.name;
              const isLocked = state === "lower";
              const accent = plan.recommended ? ACCENT : null;

              return (
                <button
                  key={plan.name}
                  type="button"
                  data-tier={plan.name}
                  aria-pressed={isSelected}
                  disabled={paymentLoading || isLocked}
                  onClick={() => {
                    if (paymentLoading || isLocked) return;

                    setSelected(plan.name);
                    setPaymentError(null);
                  }}
                  className={`
                    brain-tier-card
                    group relative flex min-w-0
                    flex-col rounded-xl border
                    p-5 text-left
                    sm:p-6
                    ${
                      isSelected
                        ? "bg-[var(--surface-hover)]"
                        : "border-[var(--border)] hover:bg-[var(--surface-hover)]"
                    }
                    ${
                      paymentLoading || isLocked
                        ? "cursor-not-allowed opacity-60"
                        : ""
                    }
                  `}
                  style={{
                    borderColor: accent
                      ? isSelected
                        ? accent
                        : `${accent}55`
                      : undefined,

                    background: accent
                      ? isSelected
                        ? `linear-gradient(145deg, ${accent}20, #111313 75%)`
                        : `linear-gradient(145deg, ${accent}0D, #111313 85%)`
                      : undefined,

                    boxShadow: accent
                      ? isSelected
                        ? `inset 0 0 0 1px ${accent}55, 0 0 24px ${accent}12`
                        : `inset 0 0 0 1px ${accent}15`
                      : undefined,

                    transition: "all 250ms ease",
                  }}
                >
                  {/* Badge */}
                  {state === "current" || state === "extend" ? (
                    <span className="absolute right-4 top-4 rounded-full border border-[var(--border)] px-2.5 py-1 text-[8px] font-medium uppercase tracking-[0.14em] text-[var(--muted)]">
                      Current plan
                    </span>
                  ) : plan.recommended ? (
                    <span
                      className="absolute right-4 top-4 rounded-full border px-2.5 py-1 text-[8px] font-medium uppercase tracking-[0.14em]"
                      style={{
                        borderColor: `${ACCENT}80`,
                        background: `${ACCENT}1A`,
                        color: ACCENT,
                      }}
                    >
                      Recommended
                    </span>
                  ) : null}

                  {/* Identity */}
                  <div className="pr-24">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted)]">
                      {plan.title}
                    </p>

                    <h3 className="mt-2 text-lg font-medium tracking-tight text-[var(--foreground)]">
                      {plan.label}
                    </h3>

                    <p className="mt-2 min-h-[60px] text-sm leading-5 text-[var(--muted)]">
                      {plan.description}
                    </p>
                  </div>

                  {/* Price */}
                  <div className="mt-5">
                    <div className="flex items-baseline gap-1.5">
                      <span
                        className="text-3xl font-medium tracking-tight"
                        style={{ color: accent ?? "var(--foreground)" }}
                      >
                        ₹{plan.price}
                      </span>

                      <span className="text-xs text-[var(--muted)]">
                        {plan.price === 0 ? "forever" : "/ month"}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-y border-[var(--border)] py-3">
                      <span className="text-xs text-[var(--muted)]">
                        Capacity
                      </span>

                      <span className="text-sm font-medium text-[var(--foreground)]">
                        {plan.capacity}
                      </span>
                    </div>
                  </div>

                  {/* Features */}
                  <div className="mt-5 flex-1">
                    <p className="mb-4 text-[10px] font-medium uppercase tracking-[0.16em] text-[var(--muted)]">
                      Includes
                    </p>

                    <div className="space-y-3">
                      {plan.features.map((feature) => (
                        <div
                          key={feature}
                          className="flex items-start gap-3"
                        >
                          <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-[var(--border)]">
                            <Check size={9} strokeWidth={1.8} />
                          </span>

                          <span className="text-sm leading-4 text-[var(--foreground)]">
                            {feature}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Footer */}
                  <div className="mt-7 flex items-center justify-between border-t border-[var(--border)] pt-4">
                    <span className="text-xs text-[var(--muted)]">
                      {isSelected
                        ? "Selected"
                        : state === "current"
                          ? "Your plan"
                          : state === "lower"
                            ? "Available after your plan ends"
                            : state === "free"
                              ? "When your plan ends"
                              : "View plan"}
                    </span>

                    <span className="text-sm text-[var(--foreground)] transition-transform group-hover:translate-x-1">
                      {isSelected ? (
                        <Check size={16} strokeWidth={1.5} />
                      ) : isLocked ? null : (
                        "→"
                      )}
                    </span>
                  </div>
                </button>
              );
            })}
          </section>

          {/* Selected plan action */}
          {selectedPlan && selectedState && (
            <section className="px-4 pb-4 sm:px-6 sm:pb-5">
              <div className="flex flex-col gap-4 rounded-xl border border-[var(--border)] px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <div>
                  <p className="text-[9px] uppercase tracking-[0.16em] text-[var(--muted)]">
                    Selected plan
                  </p>

                  <p className="mt-1 text-sm font-medium text-[var(--foreground)]">
                    {selectedPlan.title} · {selectedPlan.label}
                  </p>

                  <p className="mt-1 text-xs text-[var(--muted)]">
                    {selectedPlan.price === 0
                      ? selectedPlan.capacity
                      : `₹${selectedPlan.price} · ${selectedPlan.capacity}`}
                  </p>

                  {selectedState === "extend" && (
                    <p className="mt-2 text-xs text-[var(--muted)]">
                      This adds 30 more days to your plan. Your capacity
                      refreshes each month and is not added on top.
                    </p>
                  )}

                  {selectedState === "upgrade" && currentRank > 0 && (
                    <p className="mt-2 text-xs text-[var(--muted)]">
                      Your new plan starts right away with a fresh 30 days.
                      The rest of your current plan is not carried over.
                    </p>
                  )}
                </div>

                {selectedPlan.name === "FREE" ? (
                  <button
                    type="button"
                    onClick={handleClose}
                    className="shrink-0 rounded-lg border border-[var(--foreground)] px-5 py-2.5 text-sm font-medium text-[var(--foreground)] transition hover:bg-[var(--surface-hover)]"
                  >
                    {current === "FREE"
                      ? "Continue with Free →"
                      : "Close"}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleContinue}
                    disabled={paymentLoading}
                    className="
                      shrink-0 rounded-lg
                      border px-5 py-2.5
                      text-sm font-medium
                      transition
                      hover:opacity-90
                      active:scale-[0.98]
                      disabled:cursor-not-allowed
                      disabled:opacity-50
                    "
                    style={{
                      borderColor: selectedPlan.recommended
                        ? ACCENT
                        : "var(--foreground)",
                      color: selectedPlan.recommended
                        ? ACCENT
                        : "var(--foreground)",
                    }}
                  >
                    {paymentLoading
                      ? "Processing..."
                      : actionLabel(selectedPlan, selectedState)}
                  </button>
                )}
              </div>

              {paymentError && (
                <p
                  role="alert"
                  className="mt-3 text-sm text-[var(--foreground)]"
                >
                  {paymentError}
                </p>
              )}
            </section>
          )}

          {/* Footer */}
          <footer className="px-5 pb-5 pt-1 text-center sm:pb-6">
            <p className="text-[10px] leading-5 text-[var(--muted)]">
              Your plan decides the capabilities available to IRA. Need
              more capacity? Move to a bigger plan.
            </p>

            <button
              type="button"
              onClick={handleClose}
              disabled={paymentLoading}
              className="mt-3 text-xs text-[var(--muted)] transition hover:text-[var(--foreground)] disabled:opacity-40"
            >
              ← Go back
            </button>
          </footer>
        </div>
      </div>
    </div>
  );
}