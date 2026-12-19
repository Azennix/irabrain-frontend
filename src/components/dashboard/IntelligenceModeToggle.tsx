"use client";

import { BrainCircuit, Lock, Zap } from "lucide-react";
import type { IntelligenceMode } from "@/utils/intelligenceMode";

interface IntelligenceModeToggleProps {
  mode: IntelligenceMode;
  powerAvailable: boolean;
  requiredLabel: string;
  onChange: (mode: IntelligenceMode) => void;
  onLockedClick: () => void;
  disabled?: boolean;
}

export default function IntelligenceModeToggle({
  mode,
  powerAvailable,
  requiredLabel,
  onChange,
  onLockedClick,
  disabled = false,
}: IntelligenceModeToggleProps) {
  const isPower = mode === "power";

  return (
    <div
      role="group"
      aria-label="IRA intelligence mode"
      className="
        relative ml-1 flex h-8 items-center
        rounded-full border border-[var(--border)]
        bg-[#101010] p-[3px]
        transition-all duration-300
      "
    >
      {/* Active background */}
      <span
        aria-hidden="true"
        className={`
          absolute inset-y-[3px] w-[calc(50%-3px)]
          rounded-full transition-all duration-300
          ${
            isPower
              ? "left-[calc(50%)] bg-[#8A0303]/20 shadow-[0_0_12px_rgba(138,3,3,0.35)]"
              : "left-[3px] bg-[#EEE3D1]/[0.08]"
          }
        `}
      />

      <button
        type="button"
        aria-pressed={!isPower}
        disabled={disabled}
        onClick={() => onChange("brain")}
        title="Brain Mode"
        className={`
          relative z-10 flex h-6 items-center gap-1.5
          rounded-full px-2.5 text-[11px]
          font-medium transition-colors duration-300
          ${
            !isPower
              ? "text-[#EEE3D1]"
              : "text-[#EEE3D1]/40 hover:text-[#EEE3D1]/70"
          }
          disabled:cursor-not-allowed disabled:opacity-50
        `}
      >
        <BrainCircuit size={12} strokeWidth={1.7} />
        Brain
      </button>

      <button
        type="button"
        aria-pressed={isPower}
        disabled={disabled}
        title={
          powerAvailable
            ? "Power Mode"
            : `Available on ${requiredLabel} and above`
        }
        onClick={() =>
          powerAvailable ? onChange("power") : onLockedClick()
        }
        className={`
          relative z-10 flex h-6 items-center gap-1.5
          rounded-full px-2.5 text-[11px]
          font-medium transition-colors duration-300
          ${
            isPower
              ? "text-[#FF7777]"
              : "text-[#EEE3D1]/40 hover:text-[#EEE3D1]/70"
          }
          disabled:cursor-not-allowed disabled:opacity-50
        `}
      >
        {powerAvailable ? (
          <Zap
            size={12}
            strokeWidth={1.8}
            className={isPower ? "text-[#C62828]" : ""}
          />
        ) : (
          <Lock size={11} />
        )}
        Power
      </button>
    </div>
  );
}