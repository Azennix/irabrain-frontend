"use client";

import { useCallback, useEffect, useState } from "react";

import type { BrainModeInfo } from "@/services/api/brainApi";
import {
  getStoredIntelligenceMode,
  storeIntelligenceMode,
  type IntelligenceMode,
} from "@/utils/intelligenceMode";

/**
 * `modes` comes straight from the balance response (`balance.modes`), so
 * whether Power is unlocked is decided by the backend, never hardcoded here.
 */
export function useIntelligenceMode(
  modes?: BrainModeInfo[] | null
) {
  const [stored, setStored] =
    useState<IntelligenceMode>("brain");

  // Read the saved choice after mount (localStorage does not exist on the
  // server render).
  useEffect(() => {
    setStored(getStoredIntelligenceMode());
  }, []);

  const modesKnown = Array.isArray(modes);
  const powerInfo = modes?.find((item) => item.mode === "power");
  const powerAvailable = Boolean(powerInfo?.available);

  // The plan can drop (it ended) while "power" is still saved. Fall back to
  // Brain and save that, so the next message is not refused.
  useEffect(() => {
    if (modesKnown && !powerAvailable && stored === "power") {
      setStored("brain");
      storeIntelligenceMode("brain");
    }
  }, [modesKnown, powerAvailable, stored]);

  const setMode = useCallback((next: IntelligenceMode) => {
    setStored(next);
    storeIntelligenceMode(next);
  }, []);

  return {
    mode: (powerAvailable ? stored : "brain") as IntelligenceMode,
    setMode,
    modesKnown,
    powerAvailable,
    requiredLabel: powerInfo?.required_tier_label ?? "Plus",
  };
}