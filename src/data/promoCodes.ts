export interface PromoCode {
  code: string; // en MAJUSCULES, sans espaces
  type: 'percent' | 'fixed' | 'freeShipping';
  value?: number; // pourcentage (ex. 10 = -10 %) ou montant en euros ; inutile pour 'freeShipping'
  description?: string;
  expiresAt?: string; // date ISO, ex. '2026-12-31' (inclus)
  minSubtotal?: number; // minimum d'achat en euros (avant remise)
  active?: boolean; // false pour désactiver sans supprimer
}

// Ajouter ici les codes promo. Exemples :
//   { code: 'BIENVENUE10', type: 'percent', value: 10, expiresAt: '2026-12-31' },
//   { code: 'PORTOFFERT', type: 'freeShipping' },
//   { code: 'MERCI5', type: 'fixed', value: 5, minSubtotal: 25 },
export const promoCodes: PromoCode[] = [
  { code: 'FDPOFFERT', type: 'freeShipping', description: 'Frais de port offerts' },
];
