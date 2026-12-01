import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { call, prisma } from './helpers';

/*
 * The place picker's search. These tests add their own places (ids far above
 * any GeoNames id, with names no real place has), so they pass whether or not
 * the full list has been imported.
 */

const BASE_ID = 2_000_000_000;
const place = (n: number, data: Record<string, unknown>) => ({
  id: BASE_ID + n,
  countryCode: 'IN',
  country: 'India',
  tz: 'Asia/Kolkata',
  lat: 25,
  lng: 83,
  ...data,
});

before(async () => {
  await prisma.geoName.deleteMany({ where: { id: { gte: BASE_ID } } });
  await prisma.geoName.createMany({
    data: [
      place(1, { name: 'Zqxpur', searchKey: 'zqxpur', district: 'Chandauli', state: 'Uttar Pradesh', population: 50 }),
      place(2, { name: 'Zqxpur', searchKey: 'zqxpur', district: 'Bareilly', state: 'Uttar Pradesh', population: 900 }),
      place(3, { name: 'Zqxpur Khurd', searchKey: 'zqxpur khurd', district: 'Patna', state: 'Bihar', population: 5000 }),
      place(4, { name: 'Zqxville', nameHi: 'ज़क्सविल', searchKey: 'zqxville', state: 'Ontario', countryCode: 'CA', country: 'Canada', tz: 'America/Toronto', lat: 43.6, lng: -79.4 }),
    ],
  });
  // Two Hindi names for one place, like काशी and वाराणसी for Varanasi.
  await prisma.geoNameHindi.createMany({
    data: [
      { geoNameId: BASE_ID + 4, name: 'ज़क्सविल' },
      { geoNameId: BASE_ID + 4, name: 'क़्वज़्नगर' },
    ],
  });
});

after(async () => {
  await prisma.geoName.deleteMany({ where: { id: { gte: BASE_ID } } });
});

test('matches by name prefix, exact names first, then by population', async () => {
  const res = await call('GET', '/astrology/places?q=zqxpur');
  assert.equal(res.status, 200);
  assert.deepEqual(
    res.body.map((p: { id: string }) => p.id),
    [`gn:${BASE_ID + 2}`, `gn:${BASE_ID + 1}`, `gn:${BASE_ID + 3}`],
  );
  const [top] = res.body;
  assert.equal(top.district, 'Bareilly');
  assert.equal(top.state, 'Uttar Pradesh');
  assert.equal(top.tz, 'Asia/Kolkata');
  assert.equal(typeof top.lat, 'number');
});

test('ignores case, accents and punctuation in the query', async () => {
  const res = await call('GET', `/astrology/places?q=${encodeURIComponent('  ZQXPÚR ')}`);
  assert.equal(res.status, 200);
  assert.equal(res.body.length, 3);
});

test('text after a comma narrows by district, state or country', async () => {
  const byDistrict = await call('GET', `/astrology/places?q=${encodeURIComponent('zqxpur, chand')}`);
  assert.deepEqual(byDistrict.body.map((p: { id: string }) => p.id), [`gn:${BASE_ID + 1}`]);

  const byState = await call('GET', `/astrology/places?q=${encodeURIComponent('zqx, bihar')}`);
  assert.deepEqual(byState.body.map((p: { id: string }) => p.id), [`gn:${BASE_ID + 3}`]);

  const byCountry = await call('GET', `/astrology/places?q=${encodeURIComponent('zqx, canada')}`);
  assert.equal(byCountry.body[0].tz, 'America/Toronto');
});

test('finds places by any of their Hindi names, showing the one matched', async () => {
  const first = await call('GET', `/astrology/places?q=${encodeURIComponent('ज़क्स')}`);
  assert.equal(first.status, 200);
  assert.equal(first.body[0].id, `gn:${BASE_ID + 4}`);
  assert.equal(first.body[0].nameHi, 'ज़क्सविल');

  const second = await call('GET', `/astrology/places?q=${encodeURIComponent('क़्वज़्न')}`);
  assert.equal(second.body[0].id, `gn:${BASE_ID + 4}`);
  assert.equal(second.body[0].nameHi, 'क़्वज़्नगर');
  assert.equal(second.body.length, 1);
});

test('a built-in city keeps its slug so the panchang can link to it', async () => {
  await prisma.geoName.create({
    data: place(5, { name: 'Varanasi', searchKey: 'varanasi', district: 'Varanasi', state: 'Uttar Pradesh', population: 1_000_000_000, lat: 25.32, lng: 82.97 }),
  });
  const res = await call('GET', '/astrology/places?q=varanasi&limit=1');
  assert.equal(res.body[0].id, `gn:${BASE_ID + 5}`);
  assert.equal(res.body[0].slug, 'varanasi');
  assert.equal(res.body[0].nameHi, 'वाराणसी');
});

test('respects the limit, treats LIKE wildcards literally, and validates input', async () => {
  const limited = await call('GET', '/astrology/places?q=zqx&limit=2');
  assert.equal(limited.body.length, 2);

  // Hindi queries are matched as typed, so "%" must not act as a wildcard
  // (unescaped, "%क्सविल" would match "ज़क्सविल").
  const wildcard = await call('GET', `/astrology/places?q=${encodeURIComponent('%क्सविल')}`);
  assert.equal(wildcard.status, 200);
  assert.deepEqual(wildcard.body, []);

  assert.equal((await call('GET', '/astrology/places?q=')).status, 400);
  assert.equal((await call('GET', '/astrology/places?q=zqx&limit=50')).status, 400);
  assert.equal((await call('GET', `/astrology/places?q=${'a'.repeat(81)}`)).status, 400);
});

test('one letter answers from the built-in list of major cities', async () => {
  const res = await call('GET', '/astrology/places?q=v');
  assert.equal(res.status, 200);
  assert.ok(res.body.length > 0);
  assert.ok(res.body.every((p: { slug?: string }) => p.slug));
});
