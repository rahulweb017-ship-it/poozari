import { randomBytes } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

/**
 * End-to-end tests call a running API over HTTP and arrange data directly in
 * its database. They write real rows, so they refuse to touch anything but a
 * local instance.
 */
export const API_URL = process.env.E2E_API_URL ?? 'http://localhost:4000/api';

const isLocal = (value: string) => /\/\/([^/]*@)?(localhost|127\.0\.0\.1)[:/]/.test(value);
if (!isLocal(API_URL) || !isLocal(process.env.DATABASE_URL ?? '')) {
  throw new Error('E2E tests only run against a local API and database');
}

export const prisma = new PrismaClient();

export const unique = () => randomBytes(5).toString('hex');

export const PASSWORD = 'e2e-password-123';

/** A customer who can sign in with `email` and `PASSWORD`. */
export async function createCustomer(data: { name?: string; gotra?: string; addressLine?: string } = {}) {
  const email = `e2e-${unique()}@example.com`;
  const user = await prisma.user.create({
    data: {
      email,
      name: data.name ?? 'E2E Devotee',
      gotra: data.gotra ?? '',
      addressLine: data.addressLine ?? '',
      role: 'CUSTOMER',
      passwordHash: await bcrypt.hash(PASSWORD, 4),
    },
  });
  return { user, email, token: await login(email) };
}

export async function login(email: string): Promise<string> {
  const res = await call('POST', '/auth/customer/login', { body: { email, password: PASSWORD } });
  if (res.status >= 300) throw new Error(`Login failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.token;
}

export async function call(
  method: string,
  path: string,
  opts: { token?: string; body?: unknown } = {},
): Promise<{ status: number; body: any }> {
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
    },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const text = await res.text();
  let body: any = text;
  try {
    body = JSON.parse(text);
  } catch {
    // Not every response is JSON; keep the text.
  }
  return { status: res.status, body };
}

/** Removes customers and every row that points at them. */
export async function removeCustomers(ids: string[]) {
  await prisma.booking.deleteMany({ where: { customerId: { in: ids } } });
  await prisma.productOrder.deleteMany({ where: { customerId: { in: ids } } });
  await prisma.liveAccess.deleteMany({ where: { customerId: { in: ids } } });
  // Order items go with their order (onDelete: Cascade).
  await prisma.chadhavaOrder.deleteMany({ where: { customerId: { in: ids } } });
  await prisma.kundliProfile.deleteMany({ where: { userId: { in: ids } } });
  await prisma.user.deleteMany({ where: { id: { in: ids } } });
}
