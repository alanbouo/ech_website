import { NextRequest, NextResponse } from 'next/server';
import { fulfillOrder } from '@/lib/fulfillOrder';

export async function POST(request: NextRequest) {
  try {
    const { reference } = await request.json();

    if (typeof reference !== 'string' || !reference) {
      return NextResponse.json({ error: 'Missing reference' }, { status: 400 });
    }

    const result = await fulfillOrder(reference);
    console.log('Payment verification:', reference, result);

    return NextResponse.json({ success: result.state === 'done', ...result });
  } catch (error) {
    console.error('Payment verification error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
