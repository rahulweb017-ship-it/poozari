'use client';

import {
  ActionButton,
  AdminPageHeader,
  DataTable,
  Modal,
  Notice,
  StatusPill,
  Thumb,
  csvDate,
  csvYesNo,
  type Column,
  type CsvExportDef,
  type FilterDef,
} from '@/components/admin-kit';
import { AdminShell } from '@/components/admin-shell';
import { ImagePicker } from '@/components/image-picker';
import { MultiImagePicker } from '@/components/multi-image-picker';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/client';
import {
  formatInr,
  slugify,
  type ChadhavaEvent,
  type ChadhavaItem,
  type Temple,
} from '@poozari/shared';
import { useCallback, useEffect, useState } from 'react';

const EMPTY_EVENT = {
  title: '',
  titleHi: '',
  slug: '',
  summary: '',
  summaryHi: '',
  description: '',
  descriptionHi: '',
  images: [] as string[],
  templeId: '',
  scheduleLabel: '',
  scheduleLabelHi: '',
  eventDate: '',
  bookingClosesAt: '',
  benefits: '',
  sortOrder: '0',
  isActive: true,
};
type EventForm = typeof EMPTY_EVENT;

const EMPTY_ITEM = {
  name: '',
  nameHi: '',
  description: '',
  imageUrl: '',
  priceInr: '',
  maxQuantity: '10',
  sortOrder: '0',
};
type ItemForm = typeof EMPTY_ITEM;

/** <input type="datetime-local"> wants local "YYYY-MM-DDTHH:mm"; the API stores ISO. */
function toLocalInput(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}
const fromLocalInput = (value: string) => (value ? new Date(value).toISOString() : null);

const EVENTS_CSV: CsvExportDef<ChadhavaEvent> = {
  name: 'chadhava',
  columns: [
    { header: 'ID', value: (e) => e.id },
    { header: 'Title', value: (e) => e.title },
    { header: 'Hindi title', value: (e) => e.titleHi },
    { header: 'Slug', value: (e) => e.slug },
    { header: 'Temple', value: (e) => e.temple?.name },
    { header: 'Schedule', value: (e) => e.scheduleLabel },
    { header: 'Event date', value: (e) => csvDate(e.eventDate, true) },
    { header: 'Bookings close', value: (e) => csvDate(e.bookingClosesAt, true) },
    { header: 'Items', value: (e) => e.items.filter((i) => !i.archived).length },
    { header: 'From (INR)', value: (e) => e.fromPriceInr },
    { header: 'Active', value: (e) => csvYesNo(e.isActive) },
  ],
};

export default function AdminChadhavaPage() {
  const [events, setEvents] = useState<ChadhavaEvent[]>([]);
  const [temples, setTemples] = useState<Temple[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const [form, setForm] = useState<EventForm>(EMPTY_EVENT);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const [itemsFor, setItemsFor] = useState<string | null>(null);

  const load = useCallback(async () => {
    setEvents(await api.adminListChadhavaEvents());
  }, []);

  useEffect(() => {
    Promise.all([load(), api.listTemples().then(setTemples)])
      .catch((e: any) => setError(e.message ?? 'Could not load chadhava'))
      .finally(() => setLoading(false));
  }, [load]);

  const closeForm = useCallback(() => {
    setFormOpen(false);
    setEditingId(null);
    setForm(EMPTY_EVENT);
    setFormError('');
  }, []);

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_EVENT);
    setFormError('');
    setFormOpen(true);
  }

  function edit(event: ChadhavaEvent) {
    setEditingId(event.id);
    setFormError('');
    setForm({
      title: event.title,
      titleHi: event.titleHi,
      slug: event.slug,
      summary: event.summary,
      summaryHi: event.summaryHi,
      description: event.description,
      descriptionHi: event.descriptionHi,
      images: event.images,
      templeId: event.templeId ?? '',
      scheduleLabel: event.scheduleLabel,
      scheduleLabelHi: event.scheduleLabelHi,
      eventDate: toLocalInput(event.eventDate),
      bookingClosesAt: toLocalInput(event.bookingClosesAt),
      benefits: event.benefits.join('\n'),
      sortOrder: String(event.sortOrder),
      isActive: event.isActive,
    });
    setFormOpen(true);
  }

  async function save() {
    setBusy(true);
    setFormError('');
    setMsg('');
    try {
      const payload = {
        title: form.title.trim(),
        titleHi: form.titleHi.trim(),
        slug: form.slug.trim() || slugify(form.title),
        summary: form.summary.trim(),
        summaryHi: form.summaryHi.trim(),
        description: form.description.trim(),
        descriptionHi: form.descriptionHi.trim(),
        images: form.images,
        templeId: form.templeId || null,
        scheduleLabel: form.scheduleLabel.trim(),
        scheduleLabelHi: form.scheduleLabelHi.trim(),
        eventDate: fromLocalInput(form.eventDate),
        bookingClosesAt: fromLocalInput(form.bookingClosesAt),
        benefits: form.benefits
          .split('\n')
          .map((b) => b.trim())
          .filter(Boolean),
        sortOrder: Number(form.sortOrder) || 0,
        isActive: form.isActive,
      };
      if (editingId) {
        await api.adminUpdateChadhavaEvent(editingId, payload);
        setMsg(`Updated ${payload.title}.`);
        closeForm();
      } else {
        const created = await api.adminCreateChadhavaEvent(payload);
        setMsg(`Added ${payload.title}. Now add the items devotees can offer.`);
        closeForm();
        setItemsFor(created.id);
      }
      await load();
    } catch (e: any) {
      setFormError(e.message ?? 'Could not save');
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(event: ChadhavaEvent) {
    setError('');
    try {
      await api.adminUpdateChadhavaEvent(event.id, { isActive: !event.isActive });
      await load();
    } catch (e: any) {
      setError(e.message ?? 'Could not update');
    }
  }

  async function remove(event: ChadhavaEvent) {
    if (!window.confirm(`Delete ${event.title}? This cannot be undone. Hiding it is usually enough.`)) return;
    setError('');
    setMsg('');
    try {
      await api.adminDeleteChadhavaEvent(event.id);
      setMsg(`Deleted ${event.title}.`);
      await load();
    } catch (e: any) {
      setError(e.message ?? 'Could not delete');
    }
  }

  const columns: Column<ChadhavaEvent>[] = [
    {
      key: 'title',
      header: 'Offering',
      render: (e) => (
        <div className="flex items-center gap-3">
          <Thumb src={e.images[0]} label={e.title} />
          <div className="min-w-0">
            <div className="font-bold text-foreground">{e.title}</div>
            <div className="text-3xs text-muted-foreground">{e.temple?.name ?? 'No temple'}</div>
          </div>
        </div>
      ),
    },
    { key: 'schedule', header: 'When', render: (e) => e.scheduleLabel || csvDate(e.eventDate) || '—' },
    {
      key: 'items',
      header: 'Items',
      render: (e) => {
        const live = e.items.filter((i) => !i.archived).length;
        return live ? (
          <span>
            {live} · from <span className="font-bold text-accent">{formatInr(e.fromPriceInr ?? 0)}</span>
          </span>
        ) : (
          <span className="badge bg-amber-100 text-amber-700">No items</span>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (e) =>
        e.bookingClosed ? (
          <span className="badge bg-gray-100 text-gray-500">Closed</span>
        ) : (
          <StatusPill on={e.isActive} onLabel="Live" offLabel="Hidden" />
        ),
    },
  ];

  const filters: FilterDef<ChadhavaEvent>[] = [
    {
      key: 'status',
      label: 'Status',
      options: [
        { value: 'active', label: 'Live' },
        { value: 'inactive', label: 'Hidden' },
      ],
      match: (e, v) => (v === 'active' ? e.isActive : !e.isActive),
    },
  ];

  const itemsEvent = events.find((e) => e.id === itemsFor) ?? null;

  return (
    <AdminShell>
      <AdminPageHeader
        title="Chadhava"
        subtitle="Temple offerings devotees can book in their name."
        actions={
          <>
            <Link href="/admin/chadhava-orders" className="btn-outline text-2xs uppercase tracking-wider">
              Orders
            </Link>
            <button className="btn-primary text-2xs uppercase tracking-wider" onClick={openCreate}>
              + Add offering
            </button>
          </>
        }
      />

      <Notice error={error} message={msg} />

      <DataTable
        rows={events}
        columns={columns}
        getRowId={(e) => e.id}
        loading={loading}
        searchText={(e) => [e.title, e.titleHi, e.slug, e.temple?.name, e.scheduleLabel].filter(Boolean).join(' ')}
        searchPlaceholder="Search title, temple, schedule…"
        filters={filters}
        onRowClick={edit}
        emptyText="No offerings yet. Add one, then add its items."
        csvExport={EVENTS_CSV}
        actions={(e) => (
          <>
            <ActionButton tone="accent" onClick={() => setItemsFor(e.id)}>Items</ActionButton>
            <ActionButton onClick={() => edit(e)}>Edit</ActionButton>
            <ActionButton tone={e.isActive ? 'default' : 'success'} onClick={() => toggleActive(e)}>
              {e.isActive ? 'Hide' : 'Show'}
            </ActionButton>
            <ActionButton tone="danger" onClick={() => remove(e)}>Delete</ActionButton>
          </>
        )}
      />

      <Modal
        open={formOpen}
        title={editingId ? 'Edit offering' : 'Add an offering'}
        onClose={closeForm}
        size="lg"
        footer={
          <>
            <button className="btn-outline text-2xs uppercase tracking-wider" onClick={closeForm} disabled={busy}>
              Cancel
            </button>
            <button
              className="btn-primary text-2xs uppercase tracking-wider"
              disabled={busy || form.title.trim().length < 2}
              onClick={save}
            >
              {busy ? 'Saving…' : editingId ? 'Save changes' : 'Add offering'}
            </button>
          </>
        }
      >
        <Notice error={formError} />
        <p className="mb-4 text-2xs text-muted-foreground">
          Hindi is optional — leave it blank and Hindi readers see the English.
        </p>
        <div className="space-y-4">
          <Pair
            en={
              <TextField
                label="Title (English) *"
                value={form.title}
                onChange={(v) => setForm((f) => ({ ...f, title: v, slug: editingId ? f.slug : slugify(v) }))}
              />
            }
            hi={<TextField label="शीर्षक (Hindi)" value={form.titleHi} onChange={(v) => setForm({ ...form, titleHi: v })} />}
          />
          <TextField label="Slug *" value={form.slug} onChange={(v) => setForm({ ...form, slug: slugify(v) })} />
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Temple</label>
              <select
                className="input"
                value={form.templeId}
                onChange={(e) => setForm({ ...form, templeId: e.target.value })}
              >
                <option value="">— None —</option>
                {temples.map((temple) => (
                  <option key={temple.id} value={temple.id}>
                    {temple.name}
                  </option>
                ))}
              </select>
            </div>
            <TextField
              label="Position"
              value={form.sortOrder}
              onChange={(v) => setForm({ ...form, sortOrder: v.replace(/\D/g, '') })}
            />
          </div>
          <Pair
            en={
              <TextField
                label="Schedule label"
                placeholder="Every Saturday"
                value={form.scheduleLabel}
                onChange={(v) => setForm({ ...form, scheduleLabel: v })}
              />
            }
            hi={
              <TextField
                label="समय (Hindi)"
                placeholder="हर शनिवार"
                value={form.scheduleLabelHi}
                onChange={(v) => setForm({ ...form, scheduleLabelHi: v })}
              />
            }
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Event date (one-off only)</label>
              <input
                type="datetime-local"
                className="input"
                value={form.eventDate}
                onChange={(e) => setForm({ ...form, eventDate: e.target.value })}
              />
              <p className="mt-1 text-3xs text-muted-foreground">Leave blank for a recurring offering. One-off offerings drop off the list a day after this.</p>
            </div>
            <div>
              <label className="label">Bookings close</label>
              <input
                type="datetime-local"
                className="input"
                value={form.bookingClosesAt}
                onChange={(e) => setForm({ ...form, bookingClosesAt: e.target.value })}
              />
              <p className="mt-1 text-3xs text-muted-foreground">Optional. After this, the page shows “Bookings closed”.</p>
            </div>
          </div>
          <Pair
            en={<TextArea label="Summary (card text)" rows={2} value={form.summary} onChange={(v) => setForm({ ...form, summary: v })} />}
            hi={<TextArea label="सारांश (Hindi)" rows={2} value={form.summaryHi} onChange={(v) => setForm({ ...form, summaryHi: v })} />}
          />
          <Pair
            en={<TextArea label="Description" rows={5} value={form.description} onChange={(v) => setForm({ ...form, description: v })} />}
            hi={<TextArea label="विवरण (Hindi)" rows={5} value={form.descriptionHi} onChange={(v) => setForm({ ...form, descriptionHi: v })} />}
          />
          <TextArea
            label="Benefits (one per line)"
            rows={3}
            value={form.benefits}
            onChange={(v) => setForm({ ...form, benefits: v })}
          />
          <MultiImagePicker
            label="Images"
            hint="The first image is the cover on the listing card."
            value={form.images}
            onChange={(images) => setForm((f) => ({ ...f, images }))}
          />
          <label className="flex items-center gap-2 text-xs font-semibold text-foreground">
            <input
              type="checkbox"
              className="h-4 w-4 accent-[hsl(var(--accent))]"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
            />
            Show on the website
          </label>
        </div>
      </Modal>

      <ItemsModal event={itemsEvent} onClose={() => setItemsFor(null)} onChanged={load} />
    </AdminShell>
  );
}

/** Add, edit, archive and remove the items of one offering. */
function ItemsModal({
  event,
  onClose,
  onChanged,
}: {
  event: ChadhavaEvent | null;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const [form, setForm] = useState<ItemForm>(EMPTY_ITEM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setForm(EMPTY_ITEM);
    setEditingId(null);
    setError('');
    setMsg('');
  }, [event?.id]);

  function edit(item: ChadhavaItem) {
    setEditingId(item.id);
    setForm({
      name: item.name,
      nameHi: item.nameHi,
      description: item.description,
      imageUrl: item.imageUrl ?? '',
      priceInr: String(item.priceInr),
      maxQuantity: String(item.maxQuantity),
      sortOrder: String(item.sortOrder),
    });
  }

  async function save() {
    if (!event) return;
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const payload = {
        name: form.name.trim(),
        nameHi: form.nameHi.trim(),
        description: form.description.trim(),
        imageUrl: form.imageUrl.trim() || null,
        priceInr: Number(form.priceInr) || 0,
        maxQuantity: Number(form.maxQuantity) || 1,
        sortOrder: Number(form.sortOrder) || 0,
      };
      if (editingId) await api.adminUpdateChadhavaItem(editingId, payload);
      else await api.adminCreateChadhavaItem(event.id, payload);
      setMsg(editingId ? `Updated ${payload.name}.` : `Added ${payload.name}.`);
      setForm(EMPTY_ITEM);
      setEditingId(null);
      await onChanged();
    } catch (e: any) {
      setError(e.message ?? 'Could not save the item');
    } finally {
      setBusy(false);
    }
  }

  async function setArchived(item: ChadhavaItem, archived: boolean) {
    setError('');
    try {
      await api.adminUpdateChadhavaItem(item.id, { archived });
      await onChanged();
    } catch (e: any) {
      setError(e.message ?? 'Could not update the item');
    }
  }

  async function remove(item: ChadhavaItem) {
    if (!window.confirm(`Remove ${item.name}?`)) return;
    setError('');
    try {
      const result = await api.adminDeleteChadhavaItem(item.id);
      setMsg(
        result.archived
          ? `${item.name} has been ordered before, so it was archived rather than deleted.`
          : `Removed ${item.name}.`,
      );
      await onChanged();
    } catch (e: any) {
      setError(e.message ?? 'Could not remove the item');
    }
  }

  return (
    <Modal open={Boolean(event)} title={event ? `Items · ${event.title}` : ''} onClose={onClose} size="lg">
      <Notice error={error} message={msg} />
      <div className="card mb-5 border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-800">
        Orders keep the name and price they were bought at, so editing an item only affects new
        orders. An item that has been ordered is archived instead of deleted.
      </div>

      {event?.items.length ? (
        <ul className="mb-6 divide-y rounded-2xl border" style={{ borderColor: 'hsl(var(--border) / 0.6)' }}>
          {event.items.map((item) => (
            <li key={item.id} className={`flex flex-wrap items-center gap-3 p-3 ${item.archived ? 'opacity-50' : ''}`}>
              <Thumb src={item.imageUrl} label={item.name} />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-foreground">
                  {item.name} {item.archived ? <span className="badge bg-gray-100 text-gray-500">Archived</span> : null}
                </div>
                <div className="text-3xs text-muted-foreground">
                  {formatInr(item.priceInr)} · max {item.maxQuantity} · position {item.sortOrder}
                  {item.nameHi ? ` · ${item.nameHi}` : ' · no Hindi'}
                </div>
              </div>
              <div className="flex gap-1.5">
                <ActionButton tone="accent" onClick={() => edit(item)}>Edit</ActionButton>
                <ActionButton
                  tone={item.archived ? 'success' : 'default'}
                  onClick={() => setArchived(item, !item.archived)}
                >
                  {item.archived ? 'Restore' : 'Archive'}
                </ActionButton>
                <ActionButton tone="danger" onClick={() => remove(item)}>Remove</ActionButton>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-6 text-xs text-muted-foreground">No items yet. Devotees cannot book this until it has at least one.</p>
      )}

      <h3 className="mb-3 font-display text-sm font-bold uppercase tracking-wider text-foreground">
        {editingId ? 'Edit item' : 'Add an item'}
      </h3>
      <div className="space-y-3">
        <Pair
          en={<TextField label="Name (English) *" placeholder="Ghee Diya" value={form.name} onChange={(v) => setForm({ ...form, name: v })} />}
          hi={<TextField label="नाम (Hindi)" placeholder="घी का दीया" value={form.nameHi} onChange={(v) => setForm({ ...form, nameHi: v })} />}
        />
        <TextField label="Description" value={form.description} onChange={(v) => setForm({ ...form, description: v })} />
        <div className="grid grid-cols-3 gap-3">
          <TextField label="Price ₹ *" value={form.priceInr} onChange={(v) => setForm({ ...form, priceInr: v.replace(/\D/g, '') })} />
          <TextField label="Max per order" value={form.maxQuantity} onChange={(v) => setForm({ ...form, maxQuantity: v.replace(/\D/g, '') })} />
          <TextField label="Position" value={form.sortOrder} onChange={(v) => setForm({ ...form, sortOrder: v.replace(/\D/g, '') })} />
        </div>
        <ImagePicker
          label="Image"
          aspect="1/1"
          hint="Optional."
          value={form.imageUrl}
          onChange={(url) => setForm((f) => ({ ...f, imageUrl: url }))}
        />
        <div className="flex justify-end gap-2">
          {editingId ? (
            <button
              className="btn-outline text-2xs uppercase tracking-wider"
              onClick={() => {
                setEditingId(null);
                setForm(EMPTY_ITEM);
              }}
            >
              Cancel edit
            </button>
          ) : null}
          <button
            className="btn-primary text-2xs uppercase tracking-wider"
            disabled={busy || form.name.trim().length < 2 || !Number(form.priceInr)}
            onClick={save}
          >
            {busy ? 'Saving…' : editingId ? 'Save item' : 'Add item'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function Pair({ en, hi }: { en: React.ReactNode; hi: React.ReactNode }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {en}
      {hi}
    </div>
  );
}

function TextField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="label">{label}</label>
      <input className="input" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function TextArea({
  label,
  value,
  onChange,
  rows,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows: number;
}) {
  return (
    <div>
      <label className="label">{label}</label>
      <textarea className="input" rows={rows} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
