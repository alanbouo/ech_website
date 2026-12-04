'use client';

import { useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AlertCircle, CheckCircle, Clock } from 'lucide-react';
import { useCart } from '@/store/cart';

type PaymentState = 'checking' | 'paid' | 'unpaid' | 'unverified';

const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 3000;

// SumUp peut renvoyer ici sans paiement (retour arrière) : on n'annonce rien avant vérification
async function checkPayment(reference: string): Promise<PaymentState> {
  try {
    const response = await fetch('/api/verify-payment', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ reference }),
    });
    const data = await response.json();

    if (data.paid) return 'paid';
    return data.state === 'unpaid' ? 'unpaid' : 'unverified';
  } catch (error) {
    console.error('Error verifying payment:', error);
    return 'unverified';
  }
}

const MESSAGES: Record<PaymentState, { title: string; text: string }> = {
  checking: {
    title: 'Vérification de votre paiement…',
    text: 'Merci de patienter quelques instants.',
  },
  paid: {
    title: 'Merci pour votre commande !',
    text: 'Votre paiement a été traité avec succès.',
  },
  unpaid: {
    title: 'Paiement non finalisé',
    text: "Nous n'avons pas reçu de paiement pour cette commande. Votre panier est conservé.",
  },
  unverified: {
    title: "Nous n'avons pas pu vérifier votre paiement",
    text: 'Si vous avez payé, ne recommencez pas : contactez-nous en indiquant la référence ci-dessous.',
  },
};

function CheckoutSuccessContent() {
  const searchParams = useSearchParams();
  const reference = searchParams.get('reference');
  const { clearCart } = useCart();
  const [state, setState] = useState<PaymentState>('checking');

  useEffect(() => {
    let cancelled = false;

    async function verify() {
      if (!reference) {
        setState('unverified');
        return;
      }

      // La confirmation de SumUp peut arriver avec quelques secondes de retard
      for (let attempt = 1; attempt <= MAX_ATTEMPTS && !cancelled; attempt++) {
        const result = await checkPayment(reference);
        if (cancelled) return;

        if (result === 'paid' || attempt === MAX_ATTEMPTS) {
          setState(result);
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
      }
    }

    verify();
    return () => {
      cancelled = true;
    };
  }, [reference]);

  useEffect(() => {
    // Le panier n'est vidé qu'après un paiement confirmé
    if (state === 'paid') clearCart();
  }, [state, clearCart]);

  const Icon = state === 'paid' ? CheckCircle : state === 'checking' ? Clock : AlertCircle;
  const iconColor = state === 'paid' ? 'text-green-500' : state === 'checking' ? 'text-gray-400' : 'text-amber-500';

  return (
    <div className="max-w-2xl mx-auto px-4 py-16 text-center" aria-live="polite">
      <div className="mb-8">
        <Icon className={`w-20 h-20 mx-auto ${iconColor}`} />
      </div>

      <h1 className="text-3xl font-bold text-gray-800 mb-4">{MESSAGES[state].title}</h1>

      <p className="text-gray-600 mb-2">{MESSAGES[state].text}</p>

      {reference && (
        <p className="text-gray-600 mb-8">
          Référence de commande : <strong>{reference}</strong>
        </p>
      )}

      {state === 'paid' && (
        <p className="text-gray-600 mb-8">
          Vous recevrez un email de confirmation avec les détails de votre commande et les informations de livraison.
        </p>
      )}

      {(state === 'unpaid' || state === 'unverified') && (
        <p className="text-gray-600 mb-8">
          Un doute sur un débit ? Écrivez-nous à{' '}
          <a href="mailto:contact@cerises-hiver.com" className="text-primary underline">
            contact@cerises-hiver.com
          </a>
        </p>
      )}

      {state !== 'checking' && (
        <div className="space-x-4">
          <Link
            href={state === 'unpaid' ? '/panier' : '/'}
            className="inline-block bg-primary text-white px-6 py-3 font-medium hover:bg-primary-dark transition-colors"
          >
            {state === 'unpaid' ? 'Retour au panier' : "Retour à l'accueil"}
          </Link>
          <Link
            href="/publications"
            className="inline-block border-2 border-primary text-primary px-6 py-3 font-medium hover:bg-primary hover:text-white transition-colors"
          >
            Continuer vos achats
          </Link>
        </div>
      )}
    </div>
  );
}

export default function CheckoutSuccessPage() {
  return (
    <Suspense fallback={
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <div className="animate-pulse">
          <div className="w-20 h-20 bg-gray-200 rounded-full mx-auto mb-8"></div>
          <div className="h-8 bg-gray-200 rounded w-3/4 mx-auto mb-4"></div>
          <div className="h-4 bg-gray-200 rounded w-1/2 mx-auto"></div>
        </div>
      </div>
    }>
      <CheckoutSuccessContent />
    </Suspense>
  );
}
