import { NextRequest, NextResponse } from 'next/server';
import { fulfillOrder } from '@/lib/fulfillOrder';
import { getOrder } from '@/lib/orderStore';

export async function POST(request: NextRequest) {
  try {
    const { reference } = await request.json();

    if (typeof reference !== 'string' || !reference) {
      return NextResponse.json({ error: 'Missing reference' }, { status: 400 });
    }

    const result = await fulfillOrder(reference);
    console.log('Payment verification:', reference, result);

    // Le paiement peut être confirmé même si un mail reste à envoyer
    const paid = Boolean((await getOrder(reference))?.paidAt);

    return NextResponse.json({ success: result.state === 'done', paid, ...result });
  } catch (error) {
    console.error('Payment verification error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
