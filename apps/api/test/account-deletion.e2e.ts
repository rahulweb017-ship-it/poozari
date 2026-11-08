import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { after, test } from 'node:test';
import * as bcrypt from 'bcryptjs';
import { API_URL, call, createCustomer, login, PASSWORD, prisma, removeCustomers, unique } from './helpers';

const customers: string[] = [];
const sessions: string[] = [];

async function customer(data?: Parameters<typeof createCustomer>[0]) {
  const c = await createCustomer(data);
  customers.push(c.user.id);
  return c;
}

async function booking(customerId: string, status: 'PENDING_PAYMENT' | 'PAID' | 'COMPLETED') {
  const puja = await prisma.puja.findFirstOrThrow({ include: { packages: true } });
  return prisma.booking.create({
    data: {
      reference: `E2E-${unique()}`,
      customerId,
      pujaId: puja.id,
      packageId: puja.packages[0].id,
      status,
      devoteeName: 'Asha Sharma',
      gotra: 'Bharadwaj',
      contactPhone: '9000000001',
      contactEmail: 'asha@example.com',
      preferredDate: new Date(),
      addressLine: '12 Temple Road',
      city: 'Varanasi',
      pincode: '221001',
      notes: 'Family sankalp',
      amountInr: 5100,
      packageAmountInr: 5100,
      videoUrl: 'https://example.com/pooja.mp4',
    },
  });
}

async function order(customerId: string, status: 'PENDING_PAYMENT' | 'SHIPPED' | 'DELIVERED') {
  const product = await prisma.product.findFirstOrThrow();
  return prisma.productOrder.create({
    data: {
      reference: `E2E-${unique()}`,
      customerId,
      productId: product.id,
      status,
      productName: product.name,
      unitPriceInr: 200,
      quantity: 1,
      totalAmountInr: 200,
      customerName: 'Asha Sharma',
      contactPhone: '9000000001',
      contactEmail: 'asha@example.com',
      addressLine: '12 Temple Road',
      city: 'Varanasi',
      state: 'Uttar Pradesh',
      pincode: '221001',
    },
  });
}

async function ticket(customerId: string, status: 'SCHEDULED' | 'LIVE' | 'ENDED') {
  const session = await prisma.liveSession.create({
    data: {
      title: 'E2E darshan',
      joinPriceInr: 101,
      status,
      scheduledAt: new Date(),
      playbackUrl: 'https://example.com/stream.m3u8',
    },
  });
  sessions.push(session.id);
  await prisma.liveAccess.create({
    data: { liveSessionId: session.id, customerId, status: 'PAID', amountInr: 101 },
  });
  return session;
}

after(async () => {
  await removeCustomers(customers);
  await prisma.liveSession.deleteMany({ where: { id: { in: sessions } } });
  await prisma.$disconnect();
});

test('deleting blanks personal details and keeps financial records', async () => {
  const c = await customer({ name: 'Asha Sharma', gotra: 'Bharadwaj', addressLine: '12 Temple Road' });
  const done = await booking(c.user.id, 'COMPLETED');
  const delivered = await order(c.user.id, 'DELIVERED');
  await prisma.review.create({
    data: { bookingId: done.id, customerId: c.user.id, customerName: 'Asha Sharma', rating: 5, comment: 'Lovely' },
  });
  await prisma.otpCode.create({
    data: { identifier: c.email, channel: 'EMAIL', codeHash: 'x', expiresAt: new Date() },
  });
  await prisma.inquiry.create({ data: { name: 'Asha', email: c.email, phone: '9000000001', message: 'Hello there' } });

  const res = await call('DELETE', '/auth/me', { token: c.token });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { ok: true });

  const user = await prisma.user.findUniqueOrThrow({ where: { id: c.user.id } });
  assert.ok(user.deletedAt);
  assert.equal(user.name, 'Deleted user');
  for (const field of ['email', 'phone', 'passwordHash', 'dateOfBirth'] as const) assert.equal(user[field], null);
  for (const field of ['gotra', 'addressLine', 'city', 'state', 'pincode'] as const) assert.equal(user[field], '');

  const b = await prisma.booking.findUniqueOrThrow({ where: { id: done.id } });
  assert.equal(b.devoteeName, 'Deleted user');
  for (const field of ['gotra', 'contactPhone', 'addressLine', 'city', 'notes'] as const) assert.equal(b[field], '');
  for (const field of ['contactEmail', 'pincode', 'videoUrl'] as const) assert.equal(b[field], null);
  assert.equal(b.reference, done.reference);
  assert.equal(b.amountInr, 5100);
  assert.equal(b.status, 'COMPLETED');

  const o = await prisma.productOrder.findUniqueOrThrow({ where: { id: delivered.id } });
  assert.equal(o.customerName, 'Deleted user');
  assert.equal(o.addressLine, '');
  assert.equal(o.contactEmail, null);
  assert.equal(o.reference, delivered.reference);
  assert.equal(o.totalAmountInr, 200);

  const review = await prisma.review.findUniqueOrThrow({ where: { bookingId: done.id } });
  assert.equal(review.customerName, 'Deleted user');
  assert.equal(review.comment, '');
  assert.equal(review.rating, 5);

  assert.equal(await prisma.otpCode.count({ where: { identifier: c.email } }), 0);
  assert.equal(await prisma.inquiry.count({ where: { email: c.email } }), 0);
});

test('uploaded pooja videos are removed from storage', async () => {
  const c = await customer();
  const uploads = resolve(process.env.UPLOAD_DIR ?? 'uploads');
  const name = `e2e-${unique()}.mp4`;
  await writeFile(join(uploads, name), 'not really a video');
  const url = `${new URL(API_URL).origin}/uploads/${name}`;
  const done = await booking(c.user.id, 'COMPLETED');
  await prisma.booking.update({ where: { id: done.id }, data: { videoUrl: url } });
  assert.equal((await fetch(url)).status, 200);

  assert.equal((await call('DELETE', '/auth/me', { token: c.token })).status, 200);

  assert.equal((await fetch(url)).status, 404);
});

test('the old token and password stop working', async () => {
  const c = await customer();
  const session = await ticket(c.user.id, 'ENDED');
  await prisma.liveSession.update({ where: { id: session.id }, data: { status: 'ENDED' } });
  assert.equal((await call('DELETE', '/auth/me', { token: c.token })).status, 200);

  assert.equal((await call('GET', '/auth/me', { token: c.token })).status, 401);
  assert.equal((await call('GET', '/bookings/me', { token: c.token })).status, 401);
  assert.equal((await call('DELETE', '/auth/me', { token: c.token })).status, 401);
  const relogin = await call('POST', '/auth/customer/login', { body: { email: c.email, password: PASSWORD } });
  assert.equal(relogin.status, 401);
  // A public route that reads the token itself, so the guard doesn't protect it.
  const live = await call('GET', `/live/${session.id}`, { token: c.token });
  assert.equal(live.body.hasAccess, false);
});

test('signing up again with the same email creates a new, empty account', async () => {
  const c = await customer();
  await booking(c.user.id, 'COMPLETED');
  assert.equal((await call('DELETE', '/auth/me', { token: c.token })).status, 200);

  // A code stored directly, because OTP delivery isn't available to a test.
  await prisma.otpCode.create({
    data: {
      identifier: c.email,
      channel: 'EMAIL',
      codeHash: await bcrypt.hash('123456', 4),
      expiresAt: new Date(Date.now() + 60_000),
    },
  });
  const res = await call('POST', '/auth/otp/verify', { body: { email: c.email, code: '123456', name: 'Back Again' } });
  assert.equal(res.status, 201);
  customers.push(res.body.user.id);
  assert.notEqual(res.body.user.id, c.user.id);

  const mine = await call('GET', '/bookings/me', { token: res.body.token });
  assert.equal(mine.status, 200);
  assert.deepEqual(mine.body, []);
});

test('refused while something paid is in progress, changing nothing', async () => {
  const arrange = {
    booking: (id: string) => booking(id, 'PAID'),
    order: (id: string) => order(id, 'SHIPPED'),
    'upcoming ticket': (id: string) => ticket(id, 'SCHEDULED'),
    'live ticket': (id: string) => ticket(id, 'LIVE'),
  };
  for (const [what, make] of Object.entries(arrange)) {
    const c = await customer({ name: 'Asha Sharma' });
    await make(c.user.id);
    const res = await call('DELETE', '/auth/me', { token: c.token });
    assert.equal(res.status, 409, what);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: c.user.id } });
    assert.equal(user.deletedAt, null, what);
    assert.equal(user.name, 'Asha Sharma', what);
    assert.equal(user.email, c.email, what);
    assert.equal(await login(c.email).then(Boolean), true, what);
  }
});

test('unpaid bookings and orders are cancelled rather than blocking', async () => {
  const c = await customer();
  const pendingBooking = await booking(c.user.id, 'PENDING_PAYMENT');
  const pendingOrder = await order(c.user.id, 'PENDING_PAYMENT');
  assert.equal((await call('DELETE', '/auth/me', { token: c.token })).status, 200);
  const b = await prisma.booking.findUniqueOrThrow({ where: { id: pendingBooking.id } });
  const o = await prisma.productOrder.findUniqueOrThrow({ where: { id: pendingOrder.id } });
  assert.equal(b.status, 'CANCELLED');
  assert.equal(o.status, 'CANCELLED');
});

test('only signed-in customers can delete an account', async () => {
  assert.equal((await call('DELETE', '/auth/me')).status, 401);

  const res = await call('POST', '/auth/login', {
    body: { email: 'pandit.varanasi@poozari.com', password: 'pandit12345' },
  });
  assert.equal(res.status, 201);
  assert.equal((await call('DELETE', '/auth/me', { token: res.body.token })).status, 403);
  const pandit = await prisma.user.findUniqueOrThrow({ where: { id: res.body.user.id } });
  assert.equal(pandit.deletedAt, null);
});
