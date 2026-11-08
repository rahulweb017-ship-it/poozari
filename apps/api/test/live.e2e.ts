import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { call, createCustomer, prisma, removeCustomers } from './helpers';

const STREAM = 'https://example.com/stream.m3u8';
const customers: string[] = [];
const sessions: string[] = [];

async function session(status: 'SCHEDULED' | 'LIVE') {
  const s = await prisma.liveSession.create({
    data: {
      title: 'E2E darshan',
      joinPriceInr: 101,
      status,
      scheduledAt: new Date(Date.now() + 86_400_000),
      playbackUrl: STREAM,
    },
  });
  sessions.push(s.id);
  return s;
}

async function customer() {
  const c = await createCustomer();
  customers.push(c.user.id);
  return c;
}

const ticket = (liveSessionId: string, customerId: string, status: 'CREATED' | 'PAID') =>
  prisma.liveAccess.create({ data: { liveSessionId, customerId, status, amountInr: 101 } });

before(async () => {
  const health = await call('GET', '/pujas').catch(() => null);
  assert.ok(health, 'The API must be running');
});

after(async () => {
  await removeCustomers(customers);
  await prisma.liveSession.deleteMany({ where: { id: { in: sessions } } });
  await prisma.$disconnect();
});

test('a ticket holder has access to an upcoming session, without the stream', async () => {
  const s = await session('SCHEDULED');
  const holder = await customer();
  await ticket(s.id, holder.user.id, 'PAID');

  const { body } = await call('GET', `/live/${s.id}`, { token: holder.token });
  assert.equal(body.hasAccess, true);
  assert.equal(body.playbackUrl, null);
});

test('a ticket holder gets the stream once the session is live', async () => {
  const s = await session('LIVE');
  const holder = await customer();
  await ticket(s.id, holder.user.id, 'PAID');

  const { body } = await call('GET', `/live/${s.id}`, { token: holder.token });
  assert.equal(body.hasAccess, true);
  assert.equal(body.playbackUrl, STREAM);
});

test('no access or stream without a paid ticket', async () => {
  const s = await session('LIVE');
  const unpaid = await customer();
  await ticket(s.id, unpaid.user.id, 'CREATED');

  for (const token of [unpaid.token, undefined]) {
    const { body } = await call('GET', `/live/${s.id}`, { token });
    assert.equal(body.hasAccess, false);
    assert.equal(body.playbackUrl, null);
  }
});

test('me/sessions lists only sessions with a paid ticket and never the stream', async () => {
  const [paid, unpaid, other] = [await session('LIVE'), await session('SCHEDULED'), await session('LIVE')];
  const holder = await customer();
  await ticket(paid.id, holder.user.id, 'PAID');
  await ticket(unpaid.id, holder.user.id, 'CREATED');

  const { status, body } = await call('GET', '/live/me/sessions', { token: holder.token });
  assert.equal(status, 200);
  assert.deepEqual(body.map((s: any) => s.id), [paid.id]);
  assert.equal(body[0].hasAccess, true);
  assert.equal(body[0].playbackUrl, null);
  assert.ok(!body.some((s: any) => s.id === other.id));
});

test('me/sessions requires sign-in', async () => {
  const { status } = await call('GET', '/live/me/sessions');
  assert.equal(status, 401);
});
