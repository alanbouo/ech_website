// Exécuté une fois au démarrage du serveur
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { startReconciliation } = await import('./lib/reconcileOrders');
    startReconciliation();
  }
}
