import assert from 'node:assert/strict';
import { unlink } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { after, before, test } from 'node:test';
import * as bcrypt from 'bcryptjs';
import { PoozariClient } from '@poozari/shared';
import { API_URL, call, createCustomer, PASSWORD, prisma, removeCustomers, unique } from './helpers';

const customers: string[] = [];
const files: string[] = [];
let adminId = '';
let adminToken = '';
let eventId = '';
let otherEventId = '';
const items: Record<string, string> = {};

before(async () => {
  // A throwaway super admin, so the test never depends on the seeded password.
  const email = `e2e-admin-${unique()}@example.com`;
  const admin = await prisma.user.create({
    data: {
      email,
      name: 'E2E Admin',
      role: 'SUPER_ADMIN',
      passwordHash: await bcrypt.hash(PASSWORD, 4),
    },
  });
  adminId = admin.id;
  const login = await call('POST', '/auth/login', { body: { email, password: PASSWORD } });
  assert.equal(login.status, 201, JSON.stringify(login.body));
  adminToken = login.body.token;

  const slug = `e2e-chadhava-${unique()}`;
  const created = await call('POST', '/admin/chadhava/events', {
    token: adminToken,
    body: { slug, title: 'E2E Offering', scheduleLabel: 'Every Monday', benefits: ['Peace'] },
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  eventId = created.body.id;

  for (const [key, body] of Object.entries({
    diya: { name: 'Diya', priceInr: 101, maxQuantity: 5 },
    flowers: { name: 'Flowers', priceInr: 251 },
    retired: { name: 'Retired item', priceInr: 51, archived: true },
  })) {
    const res = await call('POST', `/admin/chadhava/events/${eventId}/items`, {
      token: adminToken,
      body,
    });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    items[key] = res.body.id;
  }

  const other = await prisma.chadhavaEvent.create({
    data: {
      slug: `e2e-other-${unique()}`,
      title: 'Other',
      items: { create: { name: 'Other item', priceInr: 11 } },
    },
    include: { items: true },
  });
  otherEventId = other.id;
  items.foreign = other.items[0].id;
});

after(async () => {
  await removeCustomers(customers);
  await prisma.chadhavaEvent.deleteMany({ where: { id: { in: [eventId, otherEventId] } } });
  await prisma.user.deleteMany({ where: { id: adminId } });
  await prisma.$disconnect();
  const uploads = resolve(process.env.UPLOAD_DIR ?? 'uploads');
  await Promise.all(files.map((f) => unlink(join(uploads, f)).catch(() => undefined)));
});

const sankalp = {
  devoteeName: 'Asha Sharma',
  gotra: 'Kashyap',
  sankalp: 'Good health for the family',
  contactPhone: '9000000001',
};

test('public listing and detail show only orderable items', async () => {
  const list = await call('GET', '/chadhava');
  assert.equal(list.status, 200);
  const listed = list.body.find((e: any) => e.id === eventId);
  assert.ok(listed, 'new event is listed');
  assert.equal(listed.fromPriceInr, 101);
  assert.deepEqual(
    listed.items.map((i: any) => i.name).sort(),
    ['Diya', 'Flowers'],
    'archived items are hidden',
  );

  const detail = await call('GET', `/chadhava/${listed.slug}`);
  assert.equal(detail.status, 200);
  assert.equal(detail.body.bookingClosed, false);

  assert.equal((await call('GET', '/chadhava/no-such-offering')).status, 404);
});

test('the total is computed on the server and items are snapshotted', async () => {
  const c = await createCustomer();
  customers.push(c.user.id);
  const res = await call('POST', '/chadhava/orders', {
    token: c.token,
    body: {
      eventId,
      items: [
        { itemId: items.diya, quantity: 3 },
        { itemId: items.flowers, quantity: 1 },
      ],
      ...sankalp,
      // Ignored: the schema has no price field and the server never reads one.
      amountInr: 1,
    },
  });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal(res.body.amountInr, 3 * 101 + 251);
  assert.equal(res.body.status, 'PENDING_PAYMENT');
  assert.match(res.body.reference, /^CHD-[A-Z0-9]{6}$/);

  // Changing the item's price later does not rewrite the order.
  await call('PATCH', `/admin/chadhava/items/${items.flowers}`, {
    token: adminToken,
    body: { priceInr: 999 },
  });
  const again = await call('GET', `/chadhava/orders/${res.body.id}`, { token: c.token });
  assert.equal(again.body.amountInr, 554);
  assert.equal(again.body.items.find((i: any) => i.name === 'Flowers').priceInr, 251);
  await call('PATCH', `/admin/chadhava/items/${items.flowers}`, {
    token: adminToken,
    body: { priceInr: 251 },
  });
});

test('invalid orders are refused', async () => {
  const c = await createCustomer();
  customers.push(c.user.id);
  const order = (lines: { itemId: string; quantity: number }[]) =>
    call('POST', '/chadhava/orders', { token: c.token, body: { eventId, items: lines, ...sankalp } });

  assert.equal((await order([{ itemId: items.diya, quantity: 6 }])).status, 400, 'over max');
  assert.equal((await order([{ itemId: items.retired, quantity: 1 }])).status, 400, 'archived');
  assert.equal((await order([{ itemId: items.foreign, quantity: 1 }])).status, 400, 'other event');
  assert.equal((await order([])).status, 400, 'empty');
  assert.equal(
    (
      await order([
        { itemId: items.diya, quantity: 1 },
        { itemId: items.diya, quantity: 1 },
      ])
    ).status,
    400,
    'duplicate line',
  );
  assert.equal(
    (await call('POST', '/chadhava/orders', { body: { eventId, items: [], ...sankalp } })).status,
    401,
    'signed out',
  );

  // Closed bookings.
  await prisma.chadhavaEvent.update({
    where: { id: eventId },
    data: { bookingClosesAt: new Date(Date.now() - 60_000) },
  });
  try {
    assert.equal((await order([{ itemId: items.diya, quantity: 1 }])).status, 400, 'closed');
  } finally {
    await prisma.chadhavaEvent.update({ where: { id: eventId }, data: { bookingClosesAt: null } });
  }
});

test('payment confirms once, owners only, and the admin video completes it', async () => {
  const c = await createCustomer();
  const stranger = await createCustomer();
  customers.push(c.user.id, stranger.user.id);

  const created = await call('POST', '/chadhava/orders', {
    token: c.token,
    body: { eventId, items: [{ itemId: items.diya, quantity: 1 }], ...sankalp },
  });
  const id = created.body.id;

  assert.equal((await call('GET', `/chadhava/orders/${id}`, { token: stranger.token })).status, 403);
  assert.equal(
    (await call('POST', `/chadhava/orders/${id}/payment-order`, { token: stranger.token })).status,
    403,
  );

  // A video cannot be attached before payment.
  assert.equal(
    (
      await call('POST', `/admin/chadhava/orders/${id}/video`, {
        token: adminToken,
        body: { videoUrl: 'https://example.com/v.mp4' },
      })
    ).status,
    400,
  );

  const pay = await call('POST', `/chadhava/orders/${id}/payment-order`, { token: c.token });
  assert.equal(pay.status, 201, JSON.stringify(pay.body));
  assert.equal(pay.body.amountInr, 101);
  assert.equal(pay.body.devMode, true, 'tests run with mock Razorpay keys');

  const verified = await call('POST', `/chadhava/orders/${id}/verify-payment`, {
    token: c.token,
    body: {},
  });
  assert.equal(verified.status, 201, JSON.stringify(verified.body));
  assert.equal(verified.body.status, 'CONFIRMED');
  assert.equal(verified.body.paymentStatus, 'PAID');
  const paidAt = verified.body.paidAt;
  assert.ok(paidAt);

  // A second verify (or a late webhook) is a no-op.
  const twice = await call('POST', `/chadhava/orders/${id}/verify-payment`, {
    token: c.token,
    body: {},
  });
  assert.equal(twice.body.status, 'CONFIRMED');
  assert.equal(twice.body.paidAt, paidAt);
  assert.equal(
    (await call('POST', `/chadhava/orders/${id}/payment-order`, { token: c.token })).status,
    400,
    'cannot pay twice',
  );

  const mine = await call('GET', '/chadhava/orders/me', { token: c.token });
  assert.deepEqual(
    mine.body.map((o: any) => o.id),
    [id],
  );

  // The admin sees it and its totals.
  const listed = await call('GET', `/admin/chadhava/orders?eventId=${eventId}&status=CONFIRMED`, {
    token: adminToken,
  });
  assert.equal(listed.status, 200);
  assert.ok(listed.body.orders.some((o: any) => o.id === id));
  assert.ok(listed.body.summary.awaitingVideo >= 1);
  assert.equal(
    (await call('GET', '/admin/chadhava/orders', { token: c.token })).status,
    403,
    'customers cannot use admin routes',
  );

  const dashboard = await call('GET', '/admin/dashboard', { token: adminToken });
  assert.ok(dashboard.body.chadhavaRevenueInr >= 101);

  // Upload the proof as a file, as the admin page does.
  const client = new PoozariClient({ baseUrl: API_URL, getToken: () => adminToken });
  const done = await client.adminChadhavaUploadVideoFile(
    id,
    new Blob(['not really a video'], { type: 'video/mp4' }),
    'offering.mp4',
  );
  assert.equal(done.status, 'COMPLETED');
  assert.match(done.videoUrl ?? '', /\/uploads\/.+\.mp4$/);
  files.push(done.videoUrl!.split('/').pop()!);
  assert.ok(done.completedAt);

  const seen = await call('GET', `/chadhava/orders/${id}`, { token: c.token });
  assert.equal(seen.body.videoUrl, done.videoUrl);
});

test('items in use are archived, and events with orders cannot be deleted', async () => {
  const removed = await call('DELETE', `/admin/chadhava/items/${items.diya}`, { token: adminToken });
  assert.equal(removed.status, 200);
  assert.equal(removed.body.archived, true, 'diya was ordered above, so it is archived');

  const unused = await call('DELETE', `/admin/chadhava/items/${items.retired}`, {
    token: adminToken,
  });
  assert.equal(unused.body.archived, false, 'never ordered, so deleted outright');

  const del = await call('DELETE', `/admin/chadhava/events/${eventId}`, { token: adminToken });
  assert.equal(del.status, 400);
  assert.match(del.body.message, /Deactivate/);
});

test('account deletion cancels unpaid orders and blanks the sankalp', async () => {
  const c = await createCustomer();
  customers.push(c.user.id);
  const created = await call('POST', '/chadhava/orders', {
    token: c.token,
    body: { eventId, items: [{ itemId: items.flowers, quantity: 1 }], ...sankalp },
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));

  const res = await call('DELETE', '/auth/me', { token: c.token });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  const order = await prisma.chadhavaOrder.findUniqueOrThrow({ where: { id: created.body.id } });
  assert.equal(order.status, 'CANCELLED');
  assert.equal(order.gotra, '');
  assert.equal(order.sankalp, '');
  assert.equal(order.contactPhone, '');
});
