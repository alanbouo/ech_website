// Stockage des commandes sur disque : un fichier JSON par commande.
// En production, ORDERS_DIR doit pointer vers un volume persistant.
import { promises as fs } from 'fs';
import path from 'path';

interface OrderItem {
  name: string;
  quantity: number;
  price: number;
}

interface CustomerInfo {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  address: string;
  city: string;
  postalCode: string;
  country: string;
}

export interface Order {
  reference: string;
  items: OrderItem[];
  customerInfo: CustomerInfo;
  totalAmount: number;
  shippingCost: number;
  discountAmount?: number;
  promoCode?: string;
  createdAt: string;
  checkoutId: string;
  paidAt?: string;
  customerEmailSentAt?: string;
  merchantEmailSentAt?: string;
}

const REFERENCE_PATTERN = /^ECH-\d+-[a-z0-9]+$/;

function ordersDir(): string {
  return process.env.ORDERS_DIR || path.join(process.cwd(), 'data', 'orders');
}

function orderPath(reference: string): string {
  return path.join(ordersDir(), `${reference}.json`);
}

export async function saveOrder(order: Order): Promise<void> {
  await fs.mkdir(ordersDir(), { recursive: true });
  const target = orderPath(order.reference);
  // Écriture puis renommage : jamais de fichier à moitié écrit
  await fs.writeFile(`${target}.tmp`, JSON.stringify(order, null, 2), { mode: 0o600 });
  await fs.rename(`${target}.tmp`, target);
}

export async function getOrder(reference: string): Promise<Order | undefined> {
  if (!REFERENCE_PATTERN.test(reference)) return undefined;
  try {
    return JSON.parse(await fs.readFile(orderPath(reference), 'utf8'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
}

export async function listOrders(): Promise<Order[]> {
  let files: string[];
  try {
    files = await fs.readdir(ordersDir());
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }

  const orders: Order[] = [];
  for (const file of files.filter((f) => f.endsWith('.json'))) {
    try {
      const order = await getOrder(file.slice(0, -'.json'.length));
      if (order) orders.push(order);
    } catch (error) {
      console.error('Unreadable order file:', file, error);
    }
  }
  return orders;
}

export async function getOrderByCheckoutId(checkoutId: string): Promise<Order | undefined> {
  return (await listOrders()).find((order) => order.checkoutId === checkoutId);
}

export async function deleteOrder(reference: string): Promise<void> {
  if (!REFERENCE_PATTERN.test(reference)) return;
  await fs.rm(orderPath(reference), { force: true });
}
