'use client';

import {
  ActionButton,
  AdminPageHeader,
  DataTable,
  DetailList,
  Modal,
  Notice,
  csvDate,
  type Column,
  type CsvExportDef,
  type FilterDef,
} from '@/components/admin-kit';
import { AdminShell } from '@/components/admin-shell';
import { Link } from '@/i18n/navigation';
import { CHADHAVA_STATUS_TONE } from '@/lib/chadhava-status';
import { api } from '@/lib/client';
import {
  CHADHAVA_STATUS_LABELS,
  ChadhavaStatus,
  formatInr,
  type ChadhavaOrder,
  type ChadhavaOrdersSummary,
} from '@poozari/shared';
import { useCallback, useEffect, useRef, useState } from 'react';

/** Mirrors the API limit for chadhava proof videos. */
const VIDEO_MAX_BYTES = 500 * 1024 * 1024;

const itemsText = (o: ChadhavaOrder) => o.items.map((i) => `${i.name} × ${i.quantity}`).join(', ');

const ORDERS_CSV: CsvExportDef<ChadhavaOrder> = {
  name: 'chadhava-orders',
  columns: [
    { header: 'Reference', value: (o) => o.reference },
    { header: 'Offering', value: (o) => o.event.title },
    { header: 'Temple', value: (o) => o.event.templeName },
    { header: 'Items', value: itemsText },
    { header: 'Amount (INR)', value: (o) => o.amountInr },
    { header: 'Status', value: (o) => CHADHAVA_STATUS_LABELS[o.status] },
    { header: 'Devotee', value: (o) => o.devoteeName },
    { header: 'Gotra', value: (o) => o.gotra },
    { header: 'Sankalp', value: (o) => o.sankalp },
    { header: 'Phone', value: (o) => o.contactPhone },
    { header: 'Email', value: (o) => o.contactEmail },
    { header: 'Booked', value: (o) => csvDate(o.createdAt, true) },
    { header: 'Paid', value: (o) => csvDate(o.paidAt, true) },
    { header: 'Video', value: (o) => o.videoUrl },
  ],
};

export default function AdminChadhavaOrdersPage() {
  const [orders, setOrders] = useState<ChadhavaOrder[]>([]);
  const [summary, setSummary] = useState<ChadhavaOrdersSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [viewing, setViewing] = useState<ChadhavaOrder | null>(null);

  const load = useCallback(async () => {
    const result = await api.adminListChadhavaOrders();
    setOrders(result.orders);
    setSummary(result.summary);
    return result.orders;
  }, []);

  useEffect(() => {
    load()
      .catch((e: any) => setError(e.message ?? 'Could not load orders'))
      .finally(() => setLoading(false));
  }, [load]);

  const closeView = useCallback(() => setViewing(null), []);

  async function afterUpload(updated: ChadhavaOrder) {
    setMsg(`Video saved for ${updated.reference}. The devotee has been notified.`);
    setViewing(updated);
    await load();
  }

  const columns: Column<ChadhavaOrder>[] = [
    {
      key: 'ref',
      header: 'Order',
      render: (o) => (
        <div>
          <div className="font-bold text-foreground">{o.reference}</div>
          <div className="text-3xs text-muted-foreground">{new Date(o.createdAt).toLocaleString('en-IN')}</div>
        </div>
      ),
    },
    {
      key: 'offering',
      header: 'Offering',
      render: (o) => (
        <div className="max-w-xs">
          <div className="font-semibold text-foreground">{o.event.title}</div>
          <div className="truncate text-3xs text-muted-foreground">{itemsText(o)}</div>
        </div>
      ),
    },
    {
      key: 'devotee',
      header: 'Devotee',
      render: (o) => (
        <div>
          <div className="text-foreground">{o.devoteeName}</div>
          <div className="text-3xs text-muted-foreground">{o.gotra ? `Gotra ${o.gotra}` : '—'}</div>
        </div>
      ),
    },
    { key: 'amount', header: 'Amount', render: (o) => <span className="font-bold text-accent">{formatInr(o.amountInr)}</span> },
    {
      key: 'status',
      header: 'Status',
      render: (o) => <span className={`badge ${CHADHAVA_STATUS_TONE[o.status] ?? ''}`}>{CHADHAVA_STATUS_LABELS[o.status]}</span>,
    },
  ];

  const events = Array.from(new Map(orders.map((o) => [o.event.id, o.event.title])).entries());
  const filters: FilterDef<ChadhavaOrder>[] = [
    {
      key: 'status',
      label: 'Status',
      options: Object.values(ChadhavaStatus).map((s) => ({ value: s, label: CHADHAVA_STATUS_LABELS[s] })),
      match: (o, v) => o.status === v,
    },
    {
      key: 'event',
      label: 'Offering',
      options: events.map(([value, label]) => ({ value, label })),
      match: (o, v) => o.event.id === v,
    },
  ];

  return (
    <AdminShell>
      <AdminPageHeader
        title="Chadhava orders"
        subtitle="Upload the offering video to complete an order."
        actions={
          <Link href="/admin/chadhava" className="btn-outline text-2xs uppercase tracking-wider">
            Manage offerings
          </Link>
        }
      />

      {summary ? (
        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <Stat label="Paid orders" value={String(summary.paidOrders)} />
          <Stat label="Awaiting video" value={String(summary.awaitingVideo)} highlight={summary.awaitingVideo > 0} />
          <Stat label="Revenue" value={formatInr(summary.revenueInr)} />
        </div>
      ) : null}

      <Notice error={error} message={msg} />

      <DataTable
        rows={orders}
        columns={columns}
        getRowId={(o) => o.id}
        loading={loading}
        searchText={(o) =>
          [o.reference, o.devoteeName, o.gotra, o.contactPhone, o.contactEmail, o.event.title].filter(Boolean).join(' ')
        }
        searchPlaceholder="Search reference, devotee, phone…"
        filters={filters}
        onRowClick={setViewing}
        emptyText="No chadhava orders yet."
        csvExport={ORDERS_CSV}
        actions={(o) => (
          <ActionButton
            tone={o.status === ChadhavaStatus.CONFIRMED ? 'accent' : 'default'}
            onClick={() => setViewing(o)}
          >
            {o.status === ChadhavaStatus.CONFIRMED ? 'Add video' : 'View'}
          </ActionButton>
        )}
      />

      <Modal open={Boolean(viewing)} title={viewing?.reference ?? ''} onClose={closeView} size="lg">
        {viewing ? (
          <div className="space-y-6">
            <DetailList
              items={[
                { label: 'Offering', value: viewing.event.title },
                { label: 'Temple', value: viewing.event.templeName },
                { label: 'Status', value: CHADHAVA_STATUS_LABELS[viewing.status] },
                { label: 'Amount', value: formatInr(viewing.amountInr) },
                { label: 'Devotee', value: viewing.devoteeName },
                { label: 'Gotra', value: viewing.gotra },
                { label: 'Sankalp', value: viewing.sankalp },
                { label: 'Phone', value: viewing.contactPhone },
                { label: 'Email', value: viewing.contactEmail },
                { label: 'Paid', value: viewing.paidAt ? new Date(viewing.paidAt).toLocaleString('en-IN') : '' },
              ]}
            />
            <div>
              <h3 className="text-3xs font-extrabold uppercase tracking-widest text-muted-foreground">Items</h3>
              <ul className="mt-2 space-y-1 text-sm">
                {viewing.items.map((i) => (
                  <li key={i.id} className="flex justify-between gap-4">
                    <span>
                      {i.name} × {i.quantity}
                    </span>
                    <span className="font-bold">{formatInr(i.priceInr * i.quantity)}</span>
                  </li>
                ))}
              </ul>
            </div>

            {viewing.videoUrl ? (
              <div>
                <h3 className="text-3xs font-extrabold uppercase tracking-widest text-muted-foreground">Video</h3>
                <a href={viewing.videoUrl} target="_blank" rel="noreferrer" className="mt-1 block break-all text-xs text-accent underline">
                  {viewing.videoUrl}
                </a>
              </div>
            ) : null}

            {viewing.status === ChadhavaStatus.CONFIRMED || viewing.status === ChadhavaStatus.COMPLETED ? (
              <VideoUpload order={viewing} onUploaded={afterUpload} />
            ) : (
              <p className="text-xs text-muted-foreground">A video can be added once the order is paid.</p>
            )}
          </div>
        ) : null}
      </Modal>
    </AdminShell>
  );
}

function Stat({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={`card p-5 ${highlight ? 'border-amber-200 bg-amber-50' : 'bg-white'}`}>
      <div className="text-2xs font-extrabold uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="mt-2 text-2xl font-black text-accent">{value}</div>
    </div>
  );
}

/** Attach the proof video: upload a file, or paste a YouTube / hosted link. */
function VideoUpload({
  order,
  onUploaded,
}: {
  order: ChadhavaOrder;
  onUploaded: (order: ChadhavaOrder) => Promise<void>;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const replacing = Boolean(order.videoUrl);

  async function uploadFile(file: File | undefined) {
    if (!file) return;
    setError('');
    if (file.size > VIDEO_MAX_BYTES) {
      setError(`That video is ${(file.size / 1048576).toFixed(0)} MB. Keep it under 500 MB, or upload it to YouTube and paste the link.`);
      return;
    }
    setBusy(true);
    try {
      await onUploaded(await api.adminChadhavaUploadVideoFile(order.id, file, file.name));
    } catch (e: any) {
      setError(e.message ?? 'Upload failed');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }

  async function saveUrl() {
    setError('');
    setBusy(true);
    try {
      await onUploaded(await api.adminChadhavaUploadVideo(order.id, { videoUrl: url.trim() }));
      setUrl('');
    } catch (e: any) {
      setError(e.message ?? 'Could not save the link');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-dashed p-4" style={{ borderColor: 'hsl(var(--accent) / 0.3)' }}>
      <h3 className="font-display text-sm font-bold uppercase tracking-wider text-foreground">
        {replacing ? 'Replace video' : 'Add the offering video'}
      </h3>
      <p className="mt-1 text-3xs text-muted-foreground">
        {replacing
          ? 'Replacing does not notify the devotee again.'
          : 'Saving marks the order complete and notifies the devotee by push and email.'}
      </p>
      {error ? <p className="mt-3 rounded-xl bg-red-50 p-2 text-xs text-red-700">{error}</p> : null}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input
          ref={input}
          type="file"
          accept="video/mp4,video/webm,video/quicktime,.m4v"
          className="hidden"
          onChange={(e) => uploadFile(e.target.files?.[0])}
        />
        <button className="btn-primary text-2xs uppercase tracking-wider" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? 'Uploading…' : 'Upload file'}
        </button>
        <span className="text-3xs uppercase text-muted-foreground">or</span>
        <input
          className="input min-w-0 flex-1"
          placeholder="https://youtu.be/…"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        <button className="btn-outline text-2xs uppercase tracking-wider" disabled={busy || !/^https?:\/\//.test(url.trim())} onClick={saveUrl}>
          Save link
        </button>
      </div>
    </div>
  );
}
