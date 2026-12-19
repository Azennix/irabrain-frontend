"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  getBrainBalance,
  type BrainBalance,
} from "@/services/api/brainApi";
import { useAuth } from "@/lib/auth/AuthProvider";

/**
 * Everything the backend sends, except user_id. The state used to copy five
 * named fields, which silently dropped the new tier, allowance,
 * percent_remaining and modes. Spreading keeps current and future fields.
 */
export type BrainBalanceState = Omit<BrainBalance, "user_id">;

export function useBrainBalance() {
  const { token } = useAuth();

  const [balance, setBalance] =
    useState<BrainBalanceState | null>(null);

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const hasBalance = useRef(false);

  const refreshBalance = useCallback(async () => {
    if (!token) {
      hasBalance.current = false;
      setBalance(null);
      return;
    }

    try {
      // "Loading..." only on the first load, so the popup does not flash
      // every time a message finishes and the balance is refreshed.
      if (!hasBalance.current) {
        setLoading(true);
      }

      setError(null);

      const { user_id: _userId, ...rest } = await getBrainBalance(token);

      hasBalance.current = true;
      setBalance(rest);
    } catch (err) {
      console.error(
        "Failed to load Brain Balance:",
        err
      );

      setError("Failed to load Brain Balance.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    refreshBalance();
  }, [refreshBalance]);

  // The chat page announces a finished payment with this event.
  useEffect(() => {
    const onUpdated = () => {
      refreshBalance();
    };

    window.addEventListener("ira:brain-balance-updated", onUpdated);

    return () => {
      window.removeEventListener(
        "ira:brain-balance-updated",
        onUpdated
      );
    };
  }, [refreshBalance]);

  return {
    balance,
    loading,
    error,
    refreshBalance,
  };
}