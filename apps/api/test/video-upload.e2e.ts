import assert from 'node:assert/strict';
import { unlink } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { after, test } from 'node:test';
import { PoozariClient } from '@poozari/shared';
import { API_URL, call, createCustomer, prisma, removeCustomers, unique } from './helpers';

const customers: string[] = [];
const files: string[] = [];

after(async () => {
  await removeCustomers(customers);
  await prisma.$disconnect();
  const uploads = resolve(process.env.UPLOAD_DIR ?? 'uploads');
  await Promise.all(files.map((f) => unlink(join(uploads, f)).catch(() => undefined)));
});

test('a browser-style Blob uploads end to end and completes the booking', async () => {
  const login = await call('POST', '/auth/login', {
    body: { email: 'pandit.varanasi@poozari.com', password: 'pandit12345' },
  });
  const profile = await prisma.panditProfile.findUniqueOrThrow({ where: { userId: login.body.user.id } });
  const c = await createCustomer();
  customers.push(c.user.id);
  const puja = await prisma.puja.findFirstOrThrow({ include: { packages: true } });
  const booking = await prisma.booking.create({
    data: {
      reference: `E2E-${unique()}`,
      customerId: c.user.id,
      pujaId: puja.id,
      packageId: puja.packages[0].id,
      status: 'IN_PROGRESS',
      devoteeName: 'Asha',
      contactPhone: '9000000001',
      preferredDate: new Date(),
      amountInr: 5100,
      assignment: { create: { panditId: profile.id, mode: 'MANUAL', status: 'ASSIGNED' } },
    },
  });

  const client = new PoozariClient({ baseUrl: API_URL, getToken: () => login.body.token });
  const updated = await client.panditUploadVideoFile(
    booking.id,
    new Blob(['not really a video'], { type: 'video/mp4' }),
    'pooja.mp4',
  );
  assert.equal(updated.status, 'COMPLETED');
  assert.match(updated.videoUrl ?? '', /\/uploads\/.+\.mp4$/);
  files.push(updated.videoUrl!.split('/').pop()!);
  assert.equal((await fetch(updated.videoUrl!)).status, 200);
});

test('a React Native file reference is appended as the file itself', async () => {
  // RN's FormData reads { uri, name, type } and streams the file. Node's would
  // stringify it, so this checks what the client hands to FormData.
  const appended: unknown[][] = [];
  const RealFormData = globalThis.FormData;
  globalThis.FormData = class {
    append(...args: unknown[]) {
      appended.push(args);
    }
  } as unknown as typeof FormData;
  try {
    const client = new PoozariClient({
      baseUrl: API_URL,
      fetchImpl: async () => new Response('{}', { status: 200 }),
    });
    const file = { uri: 'file:///video.mov', name: 'video.mov', type: 'video/quicktime' };
    await client.panditUploadVideoFile('booking', file);
    assert.deepEqual(appended, [['file', file]]);
  } finally {
    globalThis.FormData = RealFormData;
  }
});
