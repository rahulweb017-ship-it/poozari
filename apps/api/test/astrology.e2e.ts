import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { addDays, MAX_KUNDLI_PROFILES, todayIn } from '@poozari/shared';
import { sanitizeSvg } from '../src/astrology/svg-sanitize';
import { call, createCustomer, prisma, removeCustomers, unique } from './helpers';

/*
 * Runs against whichever provider the API is configured with; without
 * Prokerala keys that is the sample-data provider, which is what CI uses.
 */

const customers: string[] = [];
const festivals: string[] = [];

async function customer() {
  const c = await createCustomer();
  customers.push(c.user.id);
  return c;
}

/** Coordinates no other test (or earlier run) has asked for, so the cache starts empty. */
function freshPlace() {
  return { lat: Number((10 + Math.random() * 20).toFixed(2)), lng: Number((70 + Math.random() * 15).toFixed(2)), tz: 'Asia/Kolkata' };
}

function birth(overrides: Record<string, unknown> = {}) {
  return {
    name: 'Asha Sharma',
    gender: 'FEMALE',
    date: '1990-08-15',
    time: '14:30',
    placeName: 'Varanasi, Uttar Pradesh',
    lat: 25.32,
    lng: 82.97,
    tz: 'Asia/Kolkata',
    ...overrides,
  };
}

async function festival(data: { date: string | null; dateEnd?: string | null; kind?: string }) {
  const slug = `e2e-${unique()}`;
  const f = await prisma.festival.create({
    data: {
      name: `E2E ${slug}`,
      slug,
      kind: (data.kind ?? 'FESTIVAL') as never,
      date: data.date ? new Date(`${data.date}T00:00:00Z`) : null,
      dateEnd: data.dateEnd ? new Date(`${data.dateEnd}T00:00:00Z`) : null,
    },
  });
  festivals.push(f.id);
  return f;
}

before(async () => {
  const health = await call('GET', '/pujas').catch(() => null);
  assert.ok(health, 'The API must be running');
});

after(async () => {
  await removeCustomers(customers);
  await prisma.festival.deleteMany({ where: { id: { in: festivals } } });
  await prisma.$disconnect();
});

/* ------------------------------ Panchang ------------------------------ */

test('panchang for a listed place returns every field', async () => {
  const res = await call('GET', '/astrology/panchang?place=varanasi');
  assert.equal(res.status, 200);
  const d = res.body;
  assert.equal(d.date, todayIn('Asia/Kolkata'));
  assert.equal(d.place.name, 'Varanasi');
  assert.equal(d.place.tz, 'Asia/Kolkata');
  assert.ok(['mock', 'prokerala'].includes(d.source));
  for (const key of ['vaara', 'tithi', 'nakshatra', 'yoga', 'karana', 'sunrise', 'sunset', 'rahuKaal', 'gulikaKaal', 'yamagandaKaal', 'abhijitMuhurat', 'dishaShool', 'ayana']) {
    assert.ok(d[key], `missing ${key}`);
  }
  assert.ok(d.tithi.name && d.tithi.paksha);
  assert.match(d.sunrise, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+05:30$/);
  assert.ok(new Date(d.rahuKaal.start) < new Date(d.rahuKaal.end));
  assert.ok(new Date(d.sunrise) < new Date(d.sunset));
});

test('panchang answers in Hindi', async () => {
  const res = await call('GET', '/astrology/panchang?place=varanasi&lang=hi');
  assert.equal(res.status, 200);
  assert.equal(res.body.lang, 'hi');
  assert.match(res.body.vaara, /[ऀ-ॿ]/);
});

test('panchang accepts coordinates and caches the answer', async () => {
  const p = freshPlace();
  const date = addDays(todayIn('Asia/Kolkata'), 3);
  const qs = `/astrology/panchang?date=${date}&lat=${p.lat}&lng=${p.lng}&tz=${encodeURIComponent(p.tz)}`;
  const before = await prisma.astrologyCache.count({ where: { kind: 'panchang' } });

  const first = await call('GET', qs);
  assert.equal(first.status, 200);
  assert.equal(first.body.date, date);
  assert.equal(first.body.place.lat, p.lat);
  assert.equal(await prisma.astrologyCache.count({ where: { kind: 'panchang' } }), before + 1);

  const second = await call('GET', qs);
  assert.equal(second.status, 200);
  assert.deepEqual(second.body, first.body);
  assert.equal(await prisma.astrologyCache.count({ where: { kind: 'panchang' } }), before + 1, 'served from cache');
});

test('panchang rejects unknown places, partial coordinates and far dates', async () => {
  assert.equal((await call('GET', '/astrology/panchang?place=atlantis')).status, 400);
  assert.equal((await call('GET', '/astrology/panchang?lat=25.3')).status, 400);
  assert.equal((await call('GET', '/astrology/panchang?lat=25.3&lng=82.9&tz=Mars%2FBase')).status, 400);
  assert.equal((await call('GET', '/astrology/panchang?date=2026-02-30')).status, 400);
  const far = addDays(todayIn('Asia/Kolkata'), 400);
  assert.equal((await call('GET', `/astrology/panchang?date=${far}`)).status, 400);
});

test('month view lists every day with tithi observances and dated festivals', async () => {
  const today = todayIn('Asia/Kolkata');
  const [year, month] = today.split('-').map(Number);
  const mm = String(month).padStart(2, '0');
  const inMonth = await festival({ date: `${year}-${mm}-10`, kind: 'VRAT' });
  const spanning = await festival({ date: `${year}-${mm}-01`, dateEnd: `${year}-${mm}-03` });

  const res = await call('GET', `/astrology/panchang/month?year=${year}&month=${month}&place=new-delhi`);
  assert.equal(res.status, 200);
  const days = res.body.days as { date: string; tithi: { name: string }; observances: string[]; festivals: { id: string }[] }[];
  assert.equal(days.length, new Date(Date.UTC(year, month, 0)).getUTCDate());
  assert.ok(days.every((d) => d.tithi.name));
  assert.ok(days.find((d) => d.date === `${year}-${mm}-10`)?.festivals.some((f) => f.id === inMonth.id));
  for (const day of ['01', '02', '03']) {
    assert.ok(days.find((d) => d.date === `${year}-${mm}-${day}`)?.festivals.some((f) => f.id === spanning.id), `spans ${day}`);
  }
  assert.ok(!days.find((d) => d.date === `${year}-${mm}-04`)?.festivals.some((f) => f.id === spanning.id));
  // Over a month the moon passes Ekadashi twice and Purnima or Amavasya at least once.
  const observed = days.flatMap((d) => d.observances);
  assert.ok(observed.includes('EKADASHI'));
  assert.ok(observed.includes('PURNIMA') || observed.includes('AMAVASYA'));

  assert.equal((await call('GET', '/astrology/panchang/month?year=2026&month=13')).status, 400);
});

/* ------------------------------ Festivals ----------------------------- */

test('festivals filter by date range, including ones that span into it', async () => {
  const inside = await festival({ date: '2027-03-10' });
  const outside = await festival({ date: '2027-06-10' });
  const spanning = await festival({ date: '2027-02-27', dateEnd: '2027-03-02' });
  const undated = await festival({ date: null });

  const res = await call('GET', '/festivals?from=2027-03-01&to=2027-03-31');
  assert.equal(res.status, 200);
  const ids = (res.body as { id: string }[]).map((f) => f.id);
  assert.ok(ids.includes(inside.id));
  assert.ok(ids.includes(spanning.id));
  assert.ok(!ids.includes(outside.id));
  assert.ok(!ids.includes(undated.id));
  const found = (res.body as { id: string; date: string; kind: string; pujas: unknown[] }[]).find((f) => f.id === inside.id);
  assert.equal(found?.date, '2027-03-10');
  assert.equal(found?.kind, 'FESTIVAL');
  assert.ok(Array.isArray(found?.pujas));

  // Without a range, every festival is listed (the catalogue's use).
  const all = await call('GET', '/festivals');
  assert.ok((all.body as { id: string }[]).some((f) => f.id === undated.id));
  assert.equal((await call('GET', '/festivals?from=2027-13-01')).status, 400);
});

/* ------------------------------- Kundli ------------------------------- */

test('kundli returns the chart data and keeps names out of the cache', async () => {
  const name = `Name-${unique()}`;
  const b = birth({ name, lat: freshPlace().lat });
  const res = await call('POST', '/astrology/kundli', { body: { birth: b } });
  assert.equal(res.status, 200);
  const k = res.body;
  assert.equal(k.birth.name, name);
  assert.ok(k.moonSign && k.sunSign && k.nakshatra.name);
  assert.ok(k.nakshatra.pada >= 1 && k.nakshatra.pada <= 4);
  assert.ok(k.planets.length >= 9);
  for (const p of k.planets) {
    assert.ok(p.house === null || (p.house >= 1 && p.house <= 12));
    assert.ok(p.degree >= 0 && p.degree < 30);
  }
  assert.ok(k.dashas.length > 0);
  assert.ok(k.mangalDosha && typeof k.mangalDosha.present === 'boolean');

  const leaked = await prisma.$queryRaw<{ n: bigint }[]>`SELECT count(*) AS n FROM "AstrologyCache" WHERE payload::text LIKE ${`%${name}%`}`;
  assert.equal(Number(leaked[0].n), 0);
});

test('kundli rejects impossible birth details', async () => {
  const res = await call('POST', '/astrology/kundli', {
    body: { birth: birth({ date: '1990-02-30', time: '25:00', lat: 95, tz: 'Nowhere/City', placeName: '' }) },
  });
  assert.equal(res.status, 400);
  const message = (res.body.message as string[]).join(' ');
  for (const field of ['birth.date', 'birth.time', 'birth.lat', 'birth.tz', 'birth.placeName']) {
    assert.ok(message.includes(field), `reports ${field}`);
  }
});

test('charts come back as sanitised SVG', async () => {
  for (const style of ['north', 'south']) {
    const res = await call('POST', '/astrology/kundli/chart', { body: { birth: birth(), chartType: 'navamsa', style } });
    assert.equal(res.status, 200);
    assert.equal(res.body.style, style);
    assert.match(res.body.svg, /^<svg[\s>]/);
    assert.doesNotMatch(res.body.svg, /<script|onload=/i);
  }
  assert.equal((await call('POST', '/astrology/kundli/chart', { body: { birth: birth(), chartType: 'rasi-xyz' } })).status, 400);
});

test('the SVG sanitiser strips scripts, handlers and outside links', () => {
  const dirty = `<?xml version="1.0"?><!DOCTYPE svg [<!ENTITY x "y">]><svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)">
    <script>alert(2)</script><foreignObject><iframe src="https://evil.example"></iframe></foreignObject>
    <a href="javascript:alert(3)"><text>x</text></a><use xlink:href="#ok"/><image href="https://evil.example/a.png"/>
    <rect style="fill:url(https://evil.example/x)" ONCLICK='alert(4)'/><set attributeName="href" to="javascript:alert(5)"/>
    <!-- <script>alert(6)</script> --></svg>trailing`;
  const clean = sanitizeSvg(dirty);
  assert.match(clean, /^<svg /);
  assert.match(clean, /<\/svg>$/);
  for (const bad of [/<script/i, /onload/i, /onclick/i, /foreignObject/i, /iframe/i, /javascript:/i, /evil\.example/, /<!ENTITY/, /<set\b/i]) {
    assert.doesNotMatch(clean, bad);
  }
  assert.match(clean, /xlink:href="#ok"/, 'keeps in-document references');
  assert.throws(() => sanitizeSvg('<html>not svg</html>'));
});

/* ------------------------------ Matching ------------------------------ */

test('matching scores the eight kootas out of 36', async () => {
  const res = await call('POST', '/astrology/match', {
    body: { girl: birth(), boy: birth({ name: 'Ravi', gender: 'MALE', date: '1988-01-20', time: '06:10' }), lang: 'hi' },
  });
  assert.equal(res.status, 200);
  const m = res.body;
  assert.equal(m.max, 36);
  assert.ok(m.total >= 0 && m.total <= 36);
  assert.equal(m.kootas.length, 8);
  assert.equal(
    m.kootas.reduce((s: number, k: { obtained: number }) => s + k.obtained, 0),
    m.total,
  );
  assert.ok(m.girl.nakshatra && m.boy.rasi);
  assert.equal((await call('POST', '/astrology/match', { body: { girl: birth() } })).status, 400);
});

/* ------------------------------ Rashifal ------------------------------ */

test('rashifal covers all twelve signs and one sign on its own', async () => {
  const all = await call('GET', '/astrology/rashifal');
  assert.equal(all.status, 200);
  assert.equal(all.body.signs.length, 12);
  assert.ok(all.body.signs.every((s: { predictions: unknown[] }) => s.predictions.length > 0));
  assert.ok(['en', 'hi'].includes(all.body.textLang));

  const leo = await call('GET', '/astrology/rashifal/leo?lang=hi');
  assert.equal(leo.status, 200);
  assert.deepEqual(leo.body.signs.map((s: { sign: string }) => s.sign), ['leo']);

  assert.equal((await call('GET', '/astrology/rashifal/pluto')).status, 400);
  const far = addDays(todayIn('Asia/Kolkata'), 30);
  assert.equal((await call('GET', `/astrology/rashifal?date=${far}`)).status, 400);
});

/* --------------------------- Saved profiles --------------------------- */

const profileBody = (overrides: Record<string, unknown> = {}) => ({ ...birth(), label: 'Me', isSelf: false, ...overrides });

test('profiles need a signed-in customer', async () => {
  assert.equal((await call('GET', '/astrology/profiles')).status, 401);
  assert.equal((await call('POST', '/astrology/profiles', { body: profileBody() })).status, 401);
});

test('a customer manages their own profiles, and only theirs', async () => {
  const owner = await customer();
  const other = await customer();

  const created = await call('POST', '/astrology/profiles', { token: owner.token, body: profileBody({ isSelf: true }) });
  assert.equal(created.status, 201);
  assert.equal(created.body.date, '1990-08-15');
  assert.equal(created.body.isSelf, true);

  const second = await call('POST', '/astrology/profiles', { token: owner.token, body: profileBody({ label: 'Mother', isSelf: true }) });
  assert.equal(second.status, 201);
  const list = await call('GET', '/astrology/profiles', { token: owner.token });
  assert.equal(list.body.length, 2);
  assert.equal(list.body.filter((p: { isSelf: boolean }) => p.isSelf).length, 1, 'only one profile is "me"');

  // Someone else's profile is invisible to them.
  assert.deepEqual((await call('GET', '/astrology/profiles', { token: other.token })).body, []);
  assert.equal((await call('PATCH', `/astrology/profiles/${created.body.id}`, { token: other.token, body: { label: 'x' } })).status, 404);
  assert.equal((await call('DELETE', `/astrology/profiles/${created.body.id}`, { token: other.token })).status, 404);

  const renamed = await call('PATCH', `/astrology/profiles/${created.body.id}`, { token: owner.token, body: { label: 'Myself', time: '09:05' } });
  assert.equal(renamed.status, 200);
  assert.equal(renamed.body.label, 'Myself');
  assert.equal(renamed.body.time, '09:05');
  assert.equal(renamed.body.date, '1990-08-15', 'untouched fields stay');

  assert.equal((await call('DELETE', `/astrology/profiles/${second.body.id}`, { token: owner.token })).status, 200);
  assert.equal((await call('GET', '/astrology/profiles', { token: owner.token })).body.length, 1);
});

test(`a customer can keep at most ${MAX_KUNDLI_PROFILES} profiles`, async () => {
  const c = await customer();
  await prisma.kundliProfile.createMany({
    data: Array.from({ length: MAX_KUNDLI_PROFILES }, (_, i) => ({
      userId: c.user.id,
      label: `P${i}`,
      name: 'Asha',
      birthDate: '1990-08-15',
      birthTime: '14:30',
      placeName: 'Varanasi',
      lat: 25.32,
      lng: 82.97,
      tz: 'Asia/Kolkata',
    })),
  });
  const res = await call('POST', '/astrology/profiles', { token: c.token, body: profileBody() });
  assert.equal(res.status, 400);
});

test('deleting the account deletes saved profiles', async () => {
  const c = await customer();
  assert.equal((await call('POST', '/astrology/profiles', { token: c.token, body: profileBody() })).status, 201);
  assert.equal((await call('DELETE', '/auth/me', { token: c.token })).status, 200);
  assert.equal(await prisma.kundliProfile.count({ where: { userId: c.user.id } }), 0);
});

/* ------------------------------ Rate limit ----------------------------- */

// Last on purpose: it uses up this client's "compute" allowance for a minute.
test('compute endpoints are rate limited per client', async () => {
  let limited: { status: number; body: any } | null = null;
  for (let i = 0; i < 200 && !limited; i++) {
    const res = await call('POST', '/astrology/kundli', { body: { birth: birth() } });
    if (res.status === 429) limited = res;
    else assert.equal(res.status, 200);
  }
  assert.ok(limited, 'eventually refused');
  assert.match(String(limited?.body.message), /Too many requests/);
});
