import { NextRequest, NextResponse } from 'next/server';
import { computePricing } from '@/lib/pricing';

export async function POST(request: NextRequest) {
  try {
    const { items, country, promoCode } = await request.json();
    const result = computePricing(items, country || 'France', promoCode);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json(result.pricing);
  } catch {
    return NextResponse.json({ error: 'Requête invalide.' }, { status: 400 });
  }
}
