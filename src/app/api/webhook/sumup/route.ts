import { NextRequest, NextResponse } from 'next/server';
import { getOrderByCheckoutId } from '@/lib/orderStore';
import { fulfillOrder } from '@/lib/fulfillOrder';

// Notification SumUp : { "event_type": "CHECKOUT_STATUS_CHANGED", "id": "<checkout id>" }
// Elle n'est pas signée : on ne s'en sert que pour relire le paiement chez SumUp.
// Une réponse non 2xx demande à SumUp de renvoyer la notification plus tard.
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);

  if (body?.event_type !== 'CHECKOUT_STATUS_CHANGED' || typeof body.id !== 'string') {
    return new NextResponse(null, { status: 204 });
  }

  try {
    const order = await getOrderByCheckoutId(body.id);
    if (!order) {
      console.log('SumUp webhook: unknown checkout', body.id);
      return new NextResponse(null, { status: 204 });
    }

    const result = await fulfillOrder(order.reference);
    console.log('SumUp webhook:', order.reference, result);

    return new NextResponse(null, { status: result.state === 'retry' ? 500 : 204 });
  } catch (error) {
    console.error('Webhook processing error:', error);
    return new NextResponse(null, { status: 500 });
  }
}
