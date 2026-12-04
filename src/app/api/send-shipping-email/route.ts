import { NextRequest, NextResponse } from 'next/server';
import { sendShippingEmail } from '@/lib/email';

// POST /api/send-shipping-email
// Body: { reference, customerEmail, customerFirstName, trackingNumber, carrier, trackingUrl?, estimatedDelivery? }
export async function POST(request: NextRequest) {
  try {
    // Verify secret key
    // Pas de valeur par défaut : l'endpoint refuse si API_SECRET n'est pas configuré
    const expectedSecret = process.env.API_SECRET;
    if (!expectedSecret) {
      console.error('API_SECRET is not configured');
      return NextResponse.json({ error: 'Server misconfiguration' }, { status: 500 });
    }

    const authHeader = request.headers.get('authorization');
    if (authHeader !== `Bearer ${expectedSecret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { reference, customerEmail, customerFirstName, trackingNumber, carrier, trackingUrl, estimatedDelivery, invoicePdf } = body;

    // Validate required fields
    if (!reference || !customerEmail || !customerFirstName || !trackingNumber || !carrier) {
      return NextResponse.json(
        { error: 'Missing required fields: reference, customerEmail, customerFirstName, trackingNumber, carrier' },
        { status: 400 }
      );
    }

    const result = await sendShippingEmail({
      reference,
      customerEmail,
      customerFirstName,
      trackingNumber,
      carrier,
      trackingUrl,
      estimatedDelivery,
      invoicePdf,
    });

    if (result.success) {
      return NextResponse.json({ success: true, message: 'Shipping email sent', data: result.data });
    } else {
      return NextResponse.json({ success: false, error: result.error }, { status: 500 });
    }
  } catch (error) {
    console.error('Error sending shipping email:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
