// Same default as brainApi.ts. (This file used port 3000 before, which is
// the frontend itself; it only worked because NEXT_PUBLIC_API_URL was set.)
const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

// FREE / PLUS / PRO are on sale. MAX, TEAMS and BUSINESS exist in the
// backend but are not launched, so the server refuses them.
export type BrainTier =
  | "FREE"
  | "PLUS"
  | "PRO"
  | "MAX"
  | "TEAMS"
  | "BUSINESS";

export interface PaymentOrder {
  payment_id: number;
  provider: string;
  provider_order_id: string;
  tier: BrainTier;
  amount: string;
  currency: string;
  status: string;
}

export interface PaymentVerificationRequest {
  payment_id: number;
  provider_payment_id: string;
  signature: string;
}

export interface PaymentVerificationResponse {
  payment_id: number;
  status: string;
  provider_payment_id: string;
}

type PaymentApiError = Error & { status?: number; code?: string };

/**
 * A refused purchase (plan not available, downgrade) comes back as
 * HTTP 400 with { detail: { code, message } }. Keep the customer-facing
 * message, the code and the status on the error so the plans window can
 * show the real reason instead of a generic failure.
 */
async function buildError(
  response: Response,
  fallback: string
): Promise<PaymentApiError> {
  let detail: unknown;

  try {
    const data: unknown = await response.json();

    if (typeof data === "object" && data !== null && "detail" in data) {
      detail = (data as { detail: unknown }).detail;
    }
  } catch {
    // Not JSON: keep the fallback.
  }

  const error = new Error(fallback) as PaymentApiError;

  error.status = response.status;

  if (typeof detail === "object" && detail !== null) {
    const info = detail as { code?: unknown; message?: unknown };

    if (typeof info.code === "string") {
      error.code = info.code;
    }

    if (typeof info.message === "string" && info.message.trim()) {
      error.message = info.message;
    }
  } else if (
    typeof detail === "string" &&
    detail.trim() &&
    response.status === 400
  ) {
    error.message = detail;
  }

  return error;
}

export async function createPaymentOrder(
  token: string,
  tier: BrainTier
): Promise<PaymentOrder> {
  const response = await fetch(
    `${API_BASE_URL}/payment/orders?tier=${encodeURIComponent(tier)}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (!response.ok) {
    throw await buildError(
      response,
      `Create payment order failed: ${response.status}`
    );
  }

  return response.json();
}

export async function verifyPayment(
  token: string,
  request: PaymentVerificationRequest
): Promise<PaymentVerificationResponse> {
  const response = await fetch(
    `${API_BASE_URL}/payment/verify`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(request),
    }
  );

  if (!response.ok) {
    throw await buildError(
      response,
      `Payment verification failed: ${response.status}`
    );
  }

  return response.json();
}