import { books } from '@/data/books';
import { promoCodes, PromoCode } from '@/data/promoCodes';

export interface RequestedItem {
  bookId: string;
  quantity: number;
}

export interface PricedItem {
  name: string;
  quantity: number;
  price: number;
}

export interface Pricing {
  items: PricedItem[];
  subtotal: number;
  discountAmount: number;
  shippingCost: number;
  totalAmount: number;
  promoCode?: string;
  freeShipping?: boolean;
}

export type PricingResult =
  | { ok: true; pricing: Pricing }
  | { ok: false; error: string; promoError?: boolean };

const round2 = (n: number) => Math.round(n * 100) / 100;

export function findPromo(raw: string): PromoCode | undefined {
  const code = raw.trim().toUpperCase();
  return promoCodes.find((p) => p.code === code);
}

function checkPromo(promo: PromoCode | undefined, subtotal: number): string | null {
  if (!promo || promo.active === false) return 'Code promo invalide.';
  if (promo.expiresAt && Date.now() > new Date(`${promo.expiresAt}T23:59:59`).getTime()) {
    return 'Ce code promo a expiré.';
  }
  if (promo.minSubtotal && subtotal < promo.minSubtotal) {
    return `Ce code est valable à partir de ${promo.minSubtotal.toFixed(2)} € d'achat.`;
  }
  return null;
}

export function shippingFor(country: string, amountAfterDiscount: number): number {
  if (country === 'France') return amountAfterDiscount >= 35 ? 0 : 3;
  return 10;
}

// Recalcule tout côté serveur à partir du catalogue : on ne fait jamais confiance
// aux prix ni aux totaux envoyés par le navigateur.
export function computePricing(
  requested: RequestedItem[],
  country: string,
  promoInput?: string
): PricingResult {
  if (!Array.isArray(requested) || requested.length === 0) {
    return { ok: false, error: 'Panier vide.' };
  }

  const items: PricedItem[] = [];
  for (const r of requested) {
    const book = books.find((b) => b.id === r.bookId);
    const qty = Number(r.quantity);
    if (!book || !Number.isInteger(qty) || qty < 1 || qty > 99) {
      return { ok: false, error: 'Article invalide dans le panier.' };
    }
    items.push({ name: book.title, quantity: qty, price: book.price });
  }

  const subtotal = round2(items.reduce((s, i) => s + i.price * i.quantity, 0));

  let discountAmount = 0;
  let promoCode: string | undefined;
  let freeShipping = false;
  if (promoInput && promoInput.trim()) {
    const promo = findPromo(promoInput);
    const err = checkPromo(promo, subtotal);
    if (err || !promo) return { ok: false, error: err ?? 'Code promo invalide.', promoError: true };
    if (promo.type === 'freeShipping') {
      freeShipping = true;
    } else {
      const value = promo.value ?? 0;
      discountAmount = promo.type === 'percent' ? round2((subtotal * value) / 100) : round2(value);
      discountAmount = Math.min(discountAmount, subtotal);
    }
    promoCode = promo.code;
  }

  const discounted = round2(subtotal - discountAmount);
  const shippingCost = freeShipping ? 0 : shippingFor(country, discounted);
  const totalAmount = round2(discounted + shippingCost);

  return { ok: true, pricing: { items, subtotal, discountAmount, shippingCost, totalAmount, promoCode, freeShipping } };
}
