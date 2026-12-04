// Point d'entrée unique pour l'envoi des mails de commande : webhook SumUp,
// page de succès et rattrapage périodique passent tous par ici.
import { getOrder, saveOrder, type Order } from '@/lib/orderStore';
import { sendCustomerConfirmationEmail, sendMerchantNotificationEmail } from '@/lib/email';

const SUMUP_API_URL = 'https://api.sumup.com/v0.1';

export type FulfillResult =
  | { state: 'done' }
  | { state: 'unpaid'; status: string }
  | { state: 'unknown' }
  | { state: 'retry'; reason: string };

// Partagé via globalThis : les routes et le rattrapage peuvent charger ce module séparément
const globalLocks = globalThis as unknown as { orderLocks?: Map<string, Promise<FulfillResult>> };
const locks = (globalLocks.orderLocks ??= new Map());

export function fulfillOrder(reference: string): Promise<FulfillResult> {
  // Deux appels simultanés pour la même commande partagent le même traitement
  let running = locks.get(reference);
  if (!running) {
    running = process_(reference)
      .catch((error): FulfillResult => {
        console.error('Order processing failed:', reference, error);
        return { state: 'retry', reason: 'unexpected error' };
      })
      .finally(() => locks.delete(reference));
    locks.set(reference, running);
  }
  return running;
}

async function fetchCheckoutStatus(checkoutId: string): Promise<string> {
  const apiKey = process.env.SUMUP_API_KEY;
  if (!apiKey) throw new Error('SUMUP_API_KEY is not configured');

  const response = await fetch(`${SUMUP_API_URL}/checkouts/${checkoutId}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(`SumUp returned ${response.status}`);
  return (await response.json()).status;
}

async function process_(reference: string): Promise<FulfillResult> {
  const order: Order | undefined = await getOrder(reference);
  if (!order) return { state: 'unknown' };
  if (order.customerEmailSentAt && order.merchantEmailSentAt) return { state: 'done' };

  // Aucun mail sans confirmation du paiement par SumUp
  if (!order.paidAt) {
    const status = await fetchCheckoutStatus(order.checkoutId);
    if (status !== 'PAID') return { state: 'unpaid', status };
    order.paidAt = new Date().toISOString();
    await saveOrder(order);
  }

  // Seuls les mails pas encore partis sont (re)tentés
  if (!order.merchantEmailSentAt) {
    const result = await sendMerchantNotificationEmail(order);
    if (result.success) {
      order.merchantEmailSentAt = new Date().toISOString();
      await saveOrder(order);
    }
  }
  if (!order.customerEmailSentAt) {
    const result = await sendCustomerConfirmationEmail(order);
    if (result.success) {
      order.customerEmailSentAt = new Date().toISOString();
      await saveOrder(order);
    }
  }

  return order.customerEmailSentAt && order.merchantEmailSentAt
    ? { state: 'done' }
    : { state: 'retry', reason: 'email not sent' };
}
