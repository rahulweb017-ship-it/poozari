import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { after, before, test } from 'node:test';
import * as bcrypt from 'bcryptjs';
import { call, createCustomer, PASSWORD, prisma, removeCustomers, unique } from './helpers';

/**
 * Needs the API started with EXPO_PUSH_URL pointing at the stub below, so nothing
 * reaches Expo's real service:
 *   EXPO_PUSH_URL=http://localhost:4599/push pnpm --filter @poozari/api dev
 *   E2E_PUSH_PORT=4599 pnpm --filter @poozari/api test:e2e
 */
const PORT = Number(process.env.E2E_PUSH_PORT);
const skip = PORT ? false : 'set E2E_PUSH_PORT and start the API with EXPO_PUSH_URL';

type Sent = { to: string; title: string; body: string; data: { url: string } };

let stub: Server;
let received: Sent[] = [];
let respond: (messages: Sent[]) => { status: number; body: unknown } = (messages) => ({
  status: 200,
  body: { data: messages.map(() => ({ status: 'ok' })) },
});

const customers: string[] = [];
const expoToken = () => `ExponentPushToken[${unique()}]`;

/**
 * Waits by recipient: sends are fire-and-forget, so one from an earlier test can
 * still arrive after this test has started.
 */
async function waitForPush(to: string): Promise<Sent> {
  for (let i = 0; i < 40; i++) {
    const message = received.find((m) => m.to === to);
    if (message) return message;
    await new Promise((r) => setTimeout(r, 50));
  }
  assert.fail(`Expected a push message to ${to}`);
}

async function customerWithDevice(lang: 'en' | 'hi' = 'en') {
  const c = await createCustomer();
  customers.push(c.user.id);
  const token = expoToken();
  const res = await call('POST', '/devices', { token: c.token, body: { token, platform: 'ios', lang } });
  assert.equal(res.status, 204);
  return { ...c, device: token };
}

async function unpaidBooking(customerId: string) {
  const puja = await prisma.puja.findFirstOrThrow({ include: { packages: true } });
  const orderId = `order_e2e_${unique()}`;
  const booking = await prisma.booking.create({
    data: {
      reference: `E2E-${unique()}`,
      customerId,
      pujaId: puja.id,
      packageId: puja.packages[0].id,
      devoteeName: 'Asha Sharma',
      gotra: 'Bharadwaj',
      contactPhone: '9000000001',
      preferredDate: new Date(),
      // No address, so no pandit matches and auto-assignment stays out of it.
      city: `E2E-${unique()}`,
      amountInr: 5100,
      payment: { create: { amountInr: 5100, razorpayOrderId: orderId } },
    },
  });
  return { booking, orderId, puja };
}

/** Signed here, so settling a payment doesn't involve Razorpay. */
function verifyBody(orderId: string) {
  const paymentId = `pay_e2e_${unique()}`;
  const secret = process.env.RAZORPAY_KEY_SECRET ?? '';
  return {
    razorpay_order_id: orderId,
    razorpay_payment_id: paymentId,
    razorpay_signature: createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex'),
  };
}

before(async () => {
  if (skip) return;
  stub = createServer((req, res) => {
    let raw = '';
    req.on('data', (d) => (raw += d));
    req.on('end', () => {
      const messages = JSON.parse(raw) as Sent[];
      received.push(...messages);
      const { status, body } = respond(messages);
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
    });
  });
  await new Promise<void>((r) => stub.listen(PORT, r));
});

after(async () => {
  stub?.close();
  await removeCustomers(customers);
  await prisma.$disconnect();
});

function reset() {
  received = [];
  respond = (messages) => ({ status: 200, body: { data: messages.map(() => ({ status: 'ok' })) } });
}

test('registering requires sign-in and a real push token', { skip }, async () => {
  assert.equal((await call('POST', '/devices', { body: { token: expoToken(), platform: 'ios' } })).status, 401);
  const c = await customerWithDevice();
  const bad = await call('POST', '/devices', { token: c.token, body: { token: 'nope', platform: 'ios' } });
  assert.equal(bad.status, 400);
});

test('a phone follows whoever signed in last', { skip }, async () => {
  const first = await customerWithDevice();
  const second = await createCustomer();
  customers.push(second.user.id);
  const res = await call('POST', '/devices', {
    token: second.token,
    body: { token: first.device, platform: 'ios', lang: 'en' },
  });
  assert.equal(res.status, 204);
  const row = await prisma.deviceToken.findUniqueOrThrow({ where: { token: first.device } });
  assert.equal(row.userId, second.user.id);
});

test("unregistering can't remove someone else's token", { skip }, async () => {
  const owner = await customerWithDevice();
  const other = await createCustomer();
  customers.push(other.user.id);

  await call('POST', '/devices/unregister', { token: other.token, body: { token: owner.device } });
  assert.equal(await prisma.deviceToken.count({ where: { token: owner.device } }), 1);

  await call('POST', '/devices/unregister', { token: owner.token, body: { token: owner.device } });
  assert.equal(await prisma.deviceToken.count({ where: { token: owner.device } }), 0);
});

test('a paid booking sends one confirmation, in the phone language, with no personal details', { skip }, async () => {
  reset();
  const c = await customerWithDevice('hi');
  const { booking, orderId } = await unpaidBooking(c.user.id);

  const res = await call('POST', `/payments/${booking.id}/verify`, { token: c.token, body: verifyBody(orderId) });
  assert.ok(res.status < 300, JSON.stringify(res.body));

  const message = await waitForPush(c.device);
  assert.equal(message.title, 'बुकिंग की पुष्टि हो गई');
  assert.equal(message.data.url, `/booking/${booking.id}`);
  for (const secret of ['Asha', 'Bharadwaj', '9000000001']) assert.ok(!message.body.includes(secret));

  // Verifying again, as a racing webhook would, doesn't notify twice.
  await call('POST', `/payments/${booking.id}/verify`, { token: c.token, body: verifyBody(orderId) });
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(received.filter((m) => m.to === c.device).length, 1);
});

test('a dead token is removed and an outage never fails the payment', { skip }, async () => {
  reset();
  const dead = await customerWithDevice();
  const first = await unpaidBooking(dead.user.id);
  respond = () => ({
    status: 200,
    body: { data: [{ status: 'error', details: { error: 'DeviceNotRegistered' } }] },
  });
  await call('POST', `/payments/${first.booking.id}/verify`, { token: dead.token, body: verifyBody(first.orderId) });
  await waitForPush(dead.device);
  for (let i = 0; i < 40 && (await prisma.deviceToken.count({ where: { token: dead.device } })); i++) {
    await new Promise((r) => setTimeout(r, 50));
  }
  assert.equal(await prisma.deviceToken.count({ where: { token: dead.device } }), 0);

  reset();
  const unlucky = await customerWithDevice();
  const second = await unpaidBooking(unlucky.user.id);
  respond = () => ({ status: 500, body: {} });
  const res = await call('POST', `/payments/${second.booking.id}/verify`, {
    token: unlucky.token,
    body: verifyBody(second.orderId),
  });
  assert.ok(res.status < 300);
  assert.equal(res.body.status, 'PAID');
  assert.equal(await prisma.deviceToken.count({ where: { token: unlucky.device } }), 1);
});

test('assigning tells the pandit, and the video tells the customer', { skip }, async () => {
  reset();
  const staff = (email: string, password: string) =>
    call('POST', '/auth/login', { body: { email, password } }).then((r) => r.body);
  const adminEmail = `e2e-admin-${unique()}@example.com`;
  const adminUser = await prisma.user.create({
    data: {
      email: adminEmail,
      name: 'E2E Admin',
      role: 'SUPER_ADMIN',
      passwordHash: await bcrypt.hash(PASSWORD, 4),
    },
  });
  customers.push(adminUser.id);
  const admin = await staff(adminEmail, PASSWORD);
  const pandit = await staff('pandit.varanasi@poozari.com', 'pandit12345');
  const profile = await prisma.panditProfile.findUniqueOrThrow({ where: { userId: pandit.user.id } });
  const panditDevice = expoToken();
  await call('POST', '/devices', {
    token: pandit.token,
    body: { token: panditDevice, platform: 'ios', lang: 'en' },
  });

  try {
    const c = await customerWithDevice();
    const { booking } = await unpaidBooking(c.user.id);
    await prisma.booking.update({
      where: { id: booking.id },
      data: { status: 'PAID', payment: { update: { status: 'PAID' } } },
    });

    const assigned = await call('POST', `/admin/bookings/${booking.id}/assign`, {
      token: admin.token,
      body: { panditId: profile.id },
    });
    assert.ok(assigned.status < 300, JSON.stringify(assigned.body));
    const toPandit = await waitForPush(panditDevice);
    assert.equal(toPandit.title, 'New booking assigned');
    assert.equal(toPandit.data.url, '/pandit');

    received = [];
    const done = await call('POST', `/pandit/bookings/${booking.id}/video`, {
      token: pandit.token,
      body: { videoUrl: 'https://example.com/pooja.mp4' },
    });
    assert.ok(done.status < 300, JSON.stringify(done.body));
    const toCustomer = await waitForPush(c.device);
    assert.equal(toCustomer.title, 'Your pooja video is ready');
    assert.equal(toCustomer.data.url, `/booking/${booking.id}`);
  } finally {
    await prisma.deviceToken.deleteMany({ where: { token: panditDevice } });
  }
});

test('deleting an account removes its tokens', { skip }, async () => {
  const c = await customerWithDevice();
  assert.equal((await call('DELETE', '/auth/me', { token: c.token })).status, 200);
  assert.equal(await prisma.deviceToken.count({ where: { userId: c.user.id } }), 0);
});
