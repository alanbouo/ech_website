// Filet de sécurité si ni le webhook ni la page de succès n'ont abouti.
import { deleteOrder, listOrders } from '@/lib/orderStore';
import { fulfillOrder } from '@/lib/fulfillOrder';

const INTERVAL_MS = 5 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const RETRY_DAYS = 7;
const UNPAID_RETENTION_DAYS = 30;

async function reconcile() {
  try {
    for (const order of await listOrders()) {
      if (order.customerEmailSentAt && order.merchantEmailSentAt) continue;
      const age = Date.now() - Date.parse(order.createdAt);

      if (age < RETRY_DAYS * DAY_MS) {
        await fulfillOrder(order.reference);
      } else if (!order.paidAt && age > UNPAID_RETENTION_DAYS * DAY_MS) {
        // Paniers jamais payés : on ne conserve pas les données personnelles
        await deleteOrder(order.reference);
      }
    }
  } catch (error) {
    console.error('Order reconciliation failed:', error);
  }
}

export function startReconciliation() {
  // Les passages ne se chevauchent pas
  const loop = async () => {
    await reconcile();
    setTimeout(loop, INTERVAL_MS).unref();
  };
  setTimeout(loop, 10_000).unref();
}
