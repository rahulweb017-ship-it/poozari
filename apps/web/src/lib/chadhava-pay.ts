import { api } from '@/lib/client';
import { openRazorpayCheckout } from '@/lib/razorpay';

/**
 * Pay for a saved chadhava order: create the gateway order, open Razorpay (or
 * confirm at once in mock mode), then verify on the server. Shared by
 * checkout and the "Pay now" on an unpaid order, so the amount always comes
 * from the stored order.
 *
 * Callbacks rather than a promise: after a declined card Razorpay keeps its
 * modal open, so `onError` can fire and a retry still succeed afterwards.
 */
export async function payChadhavaOrder({
  orderId,
  description,
  prefill,
  onPaid,
  onDismiss,
  onError,
}: {
  orderId: string;
  description: string;
  prefill?: { name?: string; contact?: string; email?: string };
  onPaid: () => void;
  onDismiss: () => void;
  onError: (message: string) => void;
}): Promise<void> {
  const paymentOrder = await api.createChadhavaPaymentOrder(orderId);
  if (paymentOrder.devMode) {
    await api.verifyChadhavaPayment(orderId, {});
    onPaid();
    return;
  }
  await openRazorpayCheckout({
    order: paymentOrder,
    description,
    prefill,
    onVerify: async (response) => {
      await api.verifyChadhavaPayment(orderId, response);
      onPaid();
    },
    onDismiss,
    onError,
  });
}
