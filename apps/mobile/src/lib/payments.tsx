import { useCallback, useRef, useState } from 'react';
import {
  RazorpayCheckout,
  type CheckoutOrder,
  type CheckoutRequest,
  type CheckoutResult,
  type RazorpayResponse,
} from '@/components/razorpay-checkout';

export type PayOutcome = 'paid' | 'dismissed';

/** Promise-based Razorpay checkout. Render `element` once in the screen. */
export function useCheckout() {
  const [request, setRequest] = useState<CheckoutRequest | null>(null);
  const resolver = useRef<((r: CheckoutResult) => void) | null>(null);

  const open = useCallback(
    (req: CheckoutRequest) =>
      new Promise<CheckoutResult>((resolve) => {
        resolver.current = resolve;
        setRequest(req);
      }),
    [],
  );

  const element = (
    <RazorpayCheckout
      request={request}
      onResult={(result) => {
        setRequest(null);
        resolver.current?.(result);
        resolver.current = null;
      }}
    />
  );

  return { open, element };
}

/**
 * Run one paid flow end to end: create the order, take payment (or skip it
 * when the API runs in dev mode), then verify the signature on the server.
 * Throws with a readable message when payment fails.
 */
export async function runPayment(opts: {
  createOrder: () => Promise<CheckoutOrder & { devMode?: boolean }>;
  verify: (response: RazorpayResponse | Record<string, never>) => Promise<unknown>;
  open: (req: CheckoutRequest) => Promise<CheckoutResult>;
  description: string;
  prefill?: CheckoutRequest['prefill'];
}): Promise<PayOutcome> {
  const order = await opts.createOrder();
  if (order.devMode) {
    await opts.verify({});
    return 'paid';
  }
  const result = await opts.open({ order, description: opts.description, prefill: opts.prefill });
  if (result.type === 'dismiss') return 'dismissed';
  if (result.type === 'error') throw new Error(result.message);
  await opts.verify(result.response);
  return 'paid';
}
