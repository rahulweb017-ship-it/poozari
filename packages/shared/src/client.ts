import type {
  ChadhavaEvent,
  ChadhavaItem,
  ChadhavaOrder,
  ChadhavaOrdersSummary,
} from './chadhava';
import type {
  AstroLang,
  BirthInput,
  Festival,
  KundliChart,
  Kundli,
  KundliMatch,
  KundliProfile,
  PanchangDay,
  PanchangMonth,
  RashifalDay,
} from './astrology-types';
import type { KundliChartRequest, KundliProfileInput, UpdateKundliProfileInput } from './astrology-validation';
import type { PlaceMatch } from './places';
import type { BulkImportInput, BulkImportResult } from './csv';
import type {
  BlogPost,
  CreateBlogPostInput,
  Inquiry,
  PanditApplication,
} from './content';
import type { Currency } from './currency';
import type {
  CustomerPasswordLoginInput,
  RequestOtpInput,
  VerifyOtpInput,
} from './validation';
import type {
  Addon,
  AdminPanditOverview,
  AuthResponse,
  AccountProfile,
  ApproveApplicationResult,
  Booking,
  City,
  HomeSlide,
  LiveAccess,
  LiveCaption,
  LiveSession,
  NamedEntity,
  PanditEarning,
  PanditEarningsSummary,
  PanditProfile,
  PaymentLedgerRow,
  PaymentsSummary,
  Product,
  ProductOrder,
  Puja,
  Review,
  Settlement,
  Temple,
} from './types';

/** Date bounds are YYYY-MM-DD, inclusive, interpreted in IST. */
export interface PaymentFilters {
  from?: string;
  to?: string;
  panditId?: string;
}

function toQuery(params?: { [key: string]: string | undefined } | PaymentFilters) {
  if (!params) return '';
  const entries = Object.entries(params).filter(([, v]) => v) as [string, string][];
  return entries.length ? `?${new URLSearchParams(entries).toString()}` : '';
}

export interface ClientOptions {
  baseUrl: string;
  /** Returns the current bearer token, if any. */
  getToken?: () => string | null | undefined;
  fetchImpl?: typeof fetch;
}

export class ApiClientError extends Error {
  constructor(
    public status: number,
    message: string,
    public body?: unknown,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

/**
 * Minimal typed REST client shared by the web and (later) mobile apps.
 * Framework-agnostic: pass a token getter and a fetch implementation.
 */
export class PoozariClient {
  private readonly baseUrl: string;
  private readonly getToken?: () => string | null | undefined;
  private readonly fetchImpl: (...args: Parameters<typeof fetch>) => ReturnType<typeof fetch>;

  constructor(opts: ClientOptions) {
    this.baseUrl = opts.baseUrl.replace(/\/$/, '');
    this.getToken = opts.getToken;
    // Bind fetch to the global scope: calling a bare reference to window.fetch
    // as a method throws "Illegal invocation" in browsers.
    this.fetchImpl = opts.fetchImpl ?? ((...args) => fetch(...args));
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const headers = new Headers(init?.headers);
    headers.set('Content-Type', 'application/json');
    const token = this.getToken?.();
    if (token) headers.set('Authorization', `Bearer ${token}`);

    const res = await this.fetchImpl(`${this.baseUrl}${path}`, { ...init, headers });
    const text = await res.text();
    const body = text ? JSON.parse(text) : undefined;
    if (!res.ok) {
      const message = Array.isArray(body?.message)
        ? body.message.join(', ')
        : (body?.message ?? res.statusText);
      throw new ApiClientError(res.status, message, body);
    }
    return body as T;
  }

  private get<T>(path: string) {
    return this.request<T>(path, { method: 'GET' });
  }
  private post<T>(path: string, data?: unknown) {
    return this.request<T>(path, { method: 'POST', body: data ? JSON.stringify(data) : undefined });
  }
  private patch<T>(path: string, data?: unknown) {
    return this.request<T>(path, {
      method: 'PATCH',
      body: data ? JSON.stringify(data) : undefined,
    });
  }
  private delete<T>(path: string) {
    return this.request<T>(path, { method: 'DELETE' });
  }

  /** Multipart upload — lets the browser set the multipart boundary. */
  private async upload<T>(path: string, form: FormData): Promise<T> {
    const headers = new Headers();
    const token = this.getToken?.();
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const res = await this.fetchImpl(`${this.baseUrl}${path}`, {
      method: 'POST',
      headers,
      body: form,
    });
    const text = await res.text();
    const body = text ? JSON.parse(text) : undefined;
    if (!res.ok) {
      const message = Array.isArray(body?.message)
        ? body.message.join(', ')
        : (body?.message ?? res.statusText);
      throw new ApiClientError(res.status, message, body);
    }
    return body as T;
  }

  /* Auth */
  /** Send a one-time code. Pass exactly one of `phone` or `email`. */
  requestOtp(data: RequestOtpInput) {
    return this.post<{ ok: true; devCode?: string; resendAfterSeconds: number }>(
      '/auth/otp/request',
      data,
    );
  }
  /** Verifying a code for an unknown identifier creates the account. */
  verifyOtp(data: VerifyOtpInput) {
    return this.post<AuthResponse>('/auth/otp/verify', data);
  }
  staffLogin(data: { email: string; password: string }) {
    return this.post<AuthResponse>('/auth/login', data);
  }
  customerPasswordLogin(data: CustomerPasswordLoginInput) {
    return this.post<AuthResponse>('/auth/customer/login', data);
  }
  myProfile() {
    return this.get<AccountProfile>('/auth/me');
  }
  updateCustomerProfile(data: {
    name: string;
    email?: string;
    dateOfBirth?: string | null;
    gender?: string;
    gotra?: string;
    addressLine?: string;
    city?: string;
    state?: string;
    pincode?: string;
  }) {
    return this.patch<AuthResponse>('/auth/me', data);
  }
  changePassword(data: {
    currentPassword?: string;
    newPassword: string;
    confirmPassword: string;
  }) {
    return this.patch<{ ok: true }>('/auth/me/password', data);
  }
  deleteAccount() {
    return this.delete<{ ok: true }>('/auth/me');
  }
  registerDevice(data: { token: string; platform: 'ios' | 'android'; lang: 'en' | 'hi' }) {
    return this.post<void>('/devices', data);
  }
  unregisterDevice(token: string) {
    return this.post<void>('/devices/unregister', { token });
  }

  /* Catalog (public) */
  listPujas(params?: { locationType?: string; cityId?: string; templeId?: string; deityId?: string; festivalId?: string; benefitId?: string; q?: string }) {
    const qs = params ? '?' + new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString() : '';
    return this.get<Puja[]>(`/pujas${qs}`);
  }
  getPuja(slug: string) {
    return this.get<Puja>(`/pujas/${slug}`);
  }
  listCities() {
    return this.get<City[]>('/cities');
  }
  listTemples() {
    return this.get<Temple[]>('/temples');
  }
  listDeities() {
    return this.get<NamedEntity[]>('/deities');
  }
  /** Every festival, or only those dated within [from, to] (YYYY-MM-DD) when given. */
  listFestivals(params?: { from?: string; to?: string }) {
    return this.get<Festival[]>(`/festivals${toQuery(params)}`);
  }
  listBenefits() {
    return this.get<NamedEntity[]>('/benefits');
  }
  /** Published blog posts, newest first. */
  listBlogPosts(category?: string) {
    return this.get<BlogPost[]>(`/blog${category ? `?category=${encodeURIComponent(category)}` : ''}`);
  }
  listBlogCategories() {
    return this.get<string[]>('/blog/categories');
  }
  getBlogPost(slug: string) {
    return this.get<BlogPost>(`/blog/${slug}`);
  }

  /* Site forms */
  submitContact(data: unknown) {
    return this.post<{ ok: true; id: string }>('/contact', data);
  }
  submitEnquiry(data: unknown) {
    return this.post<{ ok: true; id: string }>('/enquiries', data);
  }
  submitPanditApplication(data: unknown) {
    return this.post<{ ok: true; id: string }>('/pandit-applications', data);
  }
  /**
   * Log a WhatsApp booking intent. Requires a signed-in devotee — anonymous
   * calls are rejected, and callers treat this as fire-and-forget.
   */
  logWhatsappLead(data: unknown) {
    return this.post<{ ok: true; id: string }>('/whatsapp-leads', data);
  }

  /** Display currencies the admin has switched on. */
  listCurrencies() {
    return this.get<Currency[]>('/currencies');
  }
  /** Active checkout add-ons, in display order. Offered on every puja. */
  listAddons() {
    return this.get<Addon[]>('/addons');
  }
  listProducts(params?: { category?: string; q?: string }) {
    const qs = params
      ? `?${new URLSearchParams(Object.entries(params).filter(([, value]) => value)).toString()}`
      : '';
    return this.get<Product[]>(`/products${qs}`);
  }
  getProduct(slug: string) {
    return this.get<Product>(`/products/${slug}`);
  }

  /* Product orders (customer) */
  createProductOrder(data: unknown) {
    return this.post<ProductOrder>('/product-orders', data);
  }
  myProductOrders() {
    return this.get<ProductOrder[]>('/product-orders/me');
  }
  getProductOrder(id: string) {
    return this.get<ProductOrder>(`/product-orders/${id}`);
  }
  createProductPaymentOrder(id: string) {
    return this.post<{
      orderId: string;
      amountInr: number;
      keyId: string;
      devMode: boolean;
    }>(`/product-orders/${id}/payment-order`);
  }
  verifyProductPayment(id: string, data: unknown) {
    return this.post<ProductOrder>(`/product-orders/${id}/verify-payment`, data);
  }

  /* Bookings (customer) */
  createBooking(data: unknown) {
    return this.post<Booking>('/bookings', data);
  }
  myBookings() {
    return this.get<Booking[]>('/bookings/me');
  }
  getBooking(id: string) {
    return this.get<Booking>(`/bookings/${id}`);
  }
  createReview(bookingId: string, data: { rating: number; comment?: string }) {
    return this.post<Review>(`/bookings/${bookingId}/review`, data);
  }

  /* Payments */
  createPaymentOrder(bookingId: string) {
    return this.post<{ orderId: string; amountInr: number; keyId: string }>(
      `/payments/${bookingId}/order`,
    );
  }
  verifyPayment(bookingId: string, data: unknown) {
    return this.post<Booking>(`/payments/${bookingId}/verify`, data);
  }

  /* Admin */
  adminDashboard() {
    return this.get<{
      totalBookings: number;
      awaitingAssignment: number;
      assigned: number;
      completed: number;
      revenueInr: number;
      pandits: number;
      customers: number;
      chadhavaPaidOrders: number;
      chadhavaAwaitingVideo: number;
      chadhavaRevenueInr: number;
    }>('/admin/dashboard');
  }
  adminListBookings(status?: string) {
    return this.get<Booking[]>(`/admin/bookings${status ? `?status=${status}` : ''}`);
  }
  adminUnassigned() {
    return this.get<Booking[]>('/admin/bookings/unassigned');
  }
  adminAutoAssign(bookingId: string) {
    return this.post<Booking>(`/admin/bookings/${bookingId}/auto-assign`);
  }
  adminAssign(bookingId: string, panditId: string) {
    return this.post<Booking>(`/admin/bookings/${bookingId}/assign`, { panditId });
  }
  adminListPandits() {
    return this.get<any[]>('/admin/pandits');
  }
  adminPanditOverview(id: string) {
    return this.get<AdminPanditOverview>(`/admin/pandits/${id}/overview`);
  }
  adminCreatePandit(data: unknown) {
    return this.post<any>('/admin/pandits', data);
  }
  adminUpdatePandit(id: string, data: unknown) {
    return this.patch<any>(`/admin/pandits/${id}`, data);
  }
  adminDeletePandit(id: string) {
    return this.delete<{ ok: true }>(`/admin/pandits/${id}`);
  }

  /* Admin email diagnostics */
  adminEmailStatus() {
    return this.get<{
      configured: boolean;
      host: string | null;
      from: string;
      notifyAddress: string | null;
      ok: boolean;
      detail: string;
    }>('/admin/email/status');
  }
  adminSendTestEmail() {
    return this.post<{ ok: true; to: string }>('/admin/email/test');
  }

  /* Admin blog */
  adminListBlogPosts() {
    return this.get<BlogPost[]>('/admin/blog');
  }
  adminCreateBlogPost(data: CreateBlogPostInput | unknown) {
    return this.post<BlogPost>('/admin/blog', data);
  }
  adminUpdateBlogPost(id: string, data: unknown) {
    return this.patch<BlogPost>(`/admin/blog/${id}`, data);
  }
  adminDeleteBlogPost(id: string) {
    return this.delete<{ ok: true }>(`/admin/blog/${id}`);
  }

  /* Admin inbox: Contact Us + puja enquiries */
  adminListInquiries(params?: { kind?: string; status?: string }) {
    const qs = params
      ? `?${new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]).toString()}`
      : '';
    return this.get<Inquiry[]>(`/admin/inquiries${qs}`);
  }
  adminUpdateInquiry(id: string, data: unknown) {
    return this.patch<Inquiry>(`/admin/inquiries/${id}`, data);
  }

  /* Admin: "Become a Pujari" applications */
  adminListPanditApplications(status?: string) {
    return this.get<PanditApplication[]>(
      `/admin/pandit-applications${status ? `?status=${status}` : ''}`,
    );
  }
  adminUpdatePanditApplication(id: string, data: unknown) {
    return this.patch<PanditApplication>(`/admin/pandit-applications/${id}`, data);
  }
  /** Creates the pujari login; the temporary password is only ever returned here. */
  adminApprovePanditApplication(id: string) {
    return this.post<ApproveApplicationResult>(`/admin/pandit-applications/${id}/approve`);
  }
  adminRejectPanditApplication(id: string, reason?: string) {
    return this.post<PanditApplication>(`/admin/pandit-applications/${id}/reject`, { reason });
  }
  /** Attention badges for the admin sidebar. */
  adminPendingCounts() {
    return this.get<{ newInquiries: number; newApplications: number; draftPosts: number }>(
      '/admin/pending-counts',
    );
  }

  /* Admin: commission, payments ledger, weekly pujari settlements */
  adminGetCommission() {
    return this.get<{ percent: number }>('/admin/settings/commission');
  }
  adminSetCommission(percent: number) {
    return this.patch<{ percent: number }>('/admin/settings/commission', { percent });
  }
  adminListPayments(params?: PaymentFilters & { tab?: string }) {
    return this.get<PaymentLedgerRow[]>(`/admin/payments${toQuery(params)}`);
  }
  adminPaymentsSummary(params?: PaymentFilters) {
    return this.get<PaymentsSummary>(`/admin/payments/summary${toQuery(params)}`);
  }
  adminListSettlements(params?: { status?: string; panditId?: string }) {
    return this.get<Settlement[]>(`/admin/settlements${toQuery(params)}`);
  }
  /** Groups the week's unsettled earnings into one settlement per pandit. */
  adminGenerateSettlements(weekStart: string) {
    return this.post<Settlement[]>('/admin/settlements', { weekStart });
  }
  adminPaySettlement(id: string, data?: { reference?: string; notes?: string }) {
    return this.post<Settlement>(`/admin/settlements/${id}/pay`, data ?? {});
  }

  /**
   * Upload an image for an admin form (puja/product cover, etc).
   * Resolves to the absolute URL to store in the record's `imageUrl`.
   */
  adminUploadImage(file: Blob, filename = 'image.jpg') {
    const form = new FormData();
    form.append('file', file, filename);
    return this.upload<{ url: string }>('/admin/uploads/image', form);
  }
  adminUploadVideo(file: Blob, filename = 'video.mp4') {
    const form = new FormData();
    form.append('file', file, filename);
    return this.upload<{ url: string }>('/admin/uploads/video', form);
  }

  /* Admin currencies */
  adminListCurrencies() {
    return this.get<Currency[]>('/admin/currencies');
  }
  adminUpsertCurrency(data: unknown) {
    return this.post<Currency>('/admin/currencies', data);
  }
  adminUpdateCurrency(code: string, data: unknown) {
    return this.patch<Currency>(`/admin/currencies/${code}`, data);
  }
  adminDeleteCurrency(code: string) {
    return this.delete<{ ok: true }>(`/admin/currencies/${code}`);
  }

  /* Admin checkout add-ons */
  /** Lists every add-on including deactivated ones. */
  adminListAddons() {
    return this.get<Addon[]>('/admin/addons');
  }
  adminCreateAddon(data: unknown) {
    return this.post<Addon>('/admin/addons', data);
  }
  adminUpdateAddon(id: string, data: unknown) {
    return this.patch<Addon>(`/admin/addons/${id}`, data);
  }
  adminDeleteAddon(id: string) {
    return this.delete<{ ok: true }>(`/admin/addons/${id}`);
  }

  /* Admin home page slider */
  /** Every slide, hidden ones included, in display order. */
  adminListHomeSlides() {
    return this.get<HomeSlide[]>('/admin/home-slides');
  }
  adminCreateHomeSlide(data: unknown) {
    return this.post<HomeSlide>('/admin/home-slides', data);
  }
  adminUpdateHomeSlide(id: string, data: unknown) {
    return this.patch<HomeSlide>(`/admin/home-slides/${id}`, data);
  }
  adminDeleteHomeSlide(id: string) {
    return this.delete<{ ok: true }>(`/admin/home-slides/${id}`);
  }
  /** Saves the display order: `ids` first to last. */
  adminReorderHomeSlides(ids: string[]) {
    return this.post<HomeSlide[]>('/admin/home-slides/reorder', { ids });
  }

  /* Admin bulk CSV import */
  /** Validate (dryRun) or apply a puja CSV. Nothing is written while issues remain. */
  adminImportPujas(data: BulkImportInput) {
    return this.post<BulkImportResult>('/admin/import/pujas', data);
  }
  /** Validate (dryRun) or apply a pandit CSV. Nothing is written while issues remain. */
  adminImportPandits(data: BulkImportInput) {
    return this.post<BulkImportResult>('/admin/import/pandits', data);
  }

  /* Admin products */
  adminListProducts() {
    return this.get<Product[]>('/admin/products');
  }
  adminCreateProduct(data: unknown) {
    return this.post<Product>('/admin/products', data);
  }
  adminUpdateProduct(id: string, data: unknown) {
    return this.patch<Product>(`/admin/products/${id}`, data);
  }
  adminDeleteProduct(id: string) {
    return this.delete<{ ok: true }>(`/admin/products/${id}`);
  }

  /* Admin catalog: pujas */
  /** Lists every puja including inactive/hidden ones. */
  adminListPujas() {
    return this.get<Puja[]>('/admin/pujas');
  }
  adminCreatePuja(data: unknown) {
    return this.post<Puja>('/admin/pujas', data);
  }
  adminUpdatePuja(id: string, data: unknown) {
    return this.patch<Puja>(`/admin/pujas/${id}`, data);
  }
  adminDeletePuja(id: string) {
    return this.delete<{ ok: true }>(`/admin/pujas/${id}`);
  }

  /* Admin catalog: cities */
  adminCreateCity(data: unknown) {
    return this.post<City>('/admin/cities', data);
  }
  adminUpdateCity(id: string, data: unknown) {
    return this.patch<City>(`/admin/cities/${id}`, data);
  }
  adminDeleteCity(id: string) {
    return this.delete<{ ok: true }>(`/admin/cities/${id}`);
  }

  /* Admin catalog: temples */
  adminCreateTemple(data: unknown) {
    return this.post<Temple>('/admin/temples', data);
  }
  adminUpdateTemple(id: string, data: unknown) {
    return this.patch<Temple>(`/admin/temples/${id}`, data);
  }
  adminDeleteTemple(id: string) {
    return this.delete<{ ok: true }>(`/admin/temples/${id}`);
  }

  /* Admin catalog: deities / festivals / benefits */
  adminCreateDeity(data: unknown) {
    return this.post<NamedEntity>('/admin/deities', data);
  }
  adminUpdateDeity(id: string, data: unknown) {
    return this.patch<NamedEntity>(`/admin/deities/${id}`, data);
  }
  adminDeleteDeity(id: string) {
    return this.delete<{ ok: true }>(`/admin/deities/${id}`);
  }
  adminCreateFestival(data: unknown) {
    return this.post<NamedEntity>('/admin/festivals', data);
  }
  adminUpdateFestival(id: string, data: unknown) {
    return this.patch<NamedEntity>(`/admin/festivals/${id}`, data);
  }
  adminDeleteFestival(id: string) {
    return this.delete<{ ok: true }>(`/admin/festivals/${id}`);
  }
  adminCreateBenefit(data: unknown) {
    return this.post<NamedEntity>('/admin/benefits', data);
  }
  adminUpdateBenefit(id: string, data: unknown) {
    return this.patch<NamedEntity>(`/admin/benefits/${id}`, data);
  }
  adminDeleteBenefit(id: string) {
    return this.delete<{ ok: true }>(`/admin/benefits/${id}`);
  }

  /* Pandit */
  panditBookings() {
    return this.get<Booking[]>('/pandit/bookings');
  }
  panditProfile() {
    return this.get<PanditProfile>('/pandit/profile');
  }
  panditUpdateProfile(data: unknown) {
    return this.patch<PanditProfile>('/pandit/profile', data);
  }
  panditSetAvailability(isAvailable: boolean) {
    return this.patch<PanditProfile>('/pandit/availability', { isAvailable });
  }
  panditEarnings(params?: { from?: string; to?: string }) {
    return this.get<PanditEarning[]>(`/pandit/earnings${toQuery(params)}`);
  }
  panditEarningsSummary(params?: { from?: string; to?: string }) {
    return this.get<PanditEarningsSummary>(`/pandit/earnings/summary${toQuery(params)}`);
  }
  panditSettlements() {
    return this.get<Settlement[]>('/pandit/settlements');
  }
  panditUpdateStatus(bookingId: string, status: string) {
    return this.patch<Booking>(`/pandit/bookings/${bookingId}/status`, { status });
  }
  panditUploadVideo(bookingId: string, data: { videoUrl: string; thumbnailUrl?: string }) {
    return this.post<Booking>(`/pandit/bookings/${bookingId}/video`, data);
  }
  /**
   * Upload a recorded video file (multipart) for a booking. Browsers pass a Blob.
   * React Native has no Blob for a file on disk, so it passes the file's location.
   */
  panditUploadVideoFile(
    bookingId: string,
    file: Blob | { uri: string; name: string; type: string },
    filename = 'pooja.webm',
  ) {
    const form = new FormData();
    if (file instanceof Blob) form.append('file', file, filename);
    else form.append('file', file as unknown as Blob);
    return this.upload<Booking>(`/pandit/bookings/${bookingId}/video-file`, form);
  }

  /* Live Darshan (public) */
  listLiveSessions(status?: 'live' | 'upcoming' | 'ended') {
    return this.get<LiveSession[]>(`/live${status ? `?status=${status}` : ''}`);
  }
  getLiveSession(id: string) {
    return this.get<LiveSession>(`/live/${id}`);
  }

  /* Live Darshan (customer) */
  createLiveOrder(liveSessionId: string) {
    return this.post<{ orderId: string; amountInr: number; keyId: string; accessId: string }>(
      `/live/${liveSessionId}/order`,
    );
  }
  verifyLiveAccess(liveSessionId: string, data: unknown) {
    return this.post<LiveAccess>(`/live/${liveSessionId}/verify`, data);
  }
  myLiveAccess() {
    return this.get<LiveAccess[]>('/live/me/access');
  }
  myLiveSessions() {
    return this.get<LiveSession[]>('/live/me/sessions');
  }

  /* Live Darshan (admin) */
  adminListLive() {
    return this.get<LiveSession[]>('/admin/live');
  }
  adminCreateLive(data: unknown) {
    return this.post<LiveSession>('/admin/live', data);
  }
  adminUpdateLive(id: string, data: unknown) {
    return this.patch<LiveSession>(`/admin/live/${id}`, data);
  }
  adminGoLive(id: string, playbackUrl?: string) {
    return this.post<LiveSession>(`/admin/live/${id}/go-live`, { playbackUrl });
  }
  adminEndLive(id: string) {
    return this.post<LiveSession>(`/admin/live/${id}/end`);
  }

  /* Live Darshan (pandit) */
  panditLiveSessions() {
    return this.get<LiveSession[]>('/pandit/live');
  }
  panditGoLive(id: string, playbackUrl?: string) {
    return this.post<LiveSession>(`/pandit/live/${id}/go-live`, { playbackUrl });
  }
  panditEndLive(id: string) {
    return this.post<LiveSession>(`/pandit/live/${id}/end`);
  }

  /* Live Darshan captions */
  /** Current caption for a session (null when none has been pushed yet). */
  getLiveCaption(id: string) {
    return this.get<LiveCaption | null>(`/live/${id}/caption`);
  }
  panditPushLiveCaption(id: string, translations: LiveCaption['translations']) {
    return this.post<LiveCaption>(`/pandit/live/${id}/captions`, { translations });
  }
  adminPushLiveCaption(id: string, translations: LiveCaption['translations']) {
    return this.post<LiveCaption>(`/admin/live/${id}/captions`, { translations });
  }

  /* Chadhava (public) */
  listChadhavaEvents() {
    return this.get<ChadhavaEvent[]>('/chadhava');
  }
  getChadhavaEvent(slug: string) {
    return this.get<ChadhavaEvent>(`/chadhava/${slug}`);
  }

  /* Chadhava orders (customer) */
  createChadhavaOrder(data: unknown) {
    return this.post<ChadhavaOrder>('/chadhava/orders', data);
  }
  myChadhavaOrders() {
    return this.get<ChadhavaOrder[]>('/chadhava/orders/me');
  }
  getChadhavaOrder(id: string) {
    return this.get<ChadhavaOrder>(`/chadhava/orders/${id}`);
  }
  createChadhavaPaymentOrder(id: string) {
    return this.post<{
      orderId: string;
      amountInr: number;
      keyId: string;
      devMode: boolean;
    }>(`/chadhava/orders/${id}/payment-order`);
  }
  verifyChadhavaPayment(id: string, data: unknown) {
    return this.post<ChadhavaOrder>(`/chadhava/orders/${id}/verify-payment`, data);
  }

  /* Admin chadhava */
  /** Every event, including inactive ones and archived items. */
  adminListChadhavaEvents() {
    return this.get<ChadhavaEvent[]>('/admin/chadhava/events');
  }
  adminCreateChadhavaEvent(data: unknown) {
    return this.post<ChadhavaEvent>('/admin/chadhava/events', data);
  }
  adminUpdateChadhavaEvent(id: string, data: unknown) {
    return this.patch<ChadhavaEvent>(`/admin/chadhava/events/${id}`, data);
  }
  adminDeleteChadhavaEvent(id: string) {
    return this.delete<{ ok: true }>(`/admin/chadhava/events/${id}`);
  }
  adminCreateChadhavaItem(eventId: string, data: unknown) {
    return this.post<ChadhavaItem>(`/admin/chadhava/events/${eventId}/items`, data);
  }
  adminUpdateChadhavaItem(itemId: string, data: unknown) {
    return this.patch<ChadhavaItem>(`/admin/chadhava/items/${itemId}`, data);
  }
  adminDeleteChadhavaItem(itemId: string) {
    return this.delete<{ ok: true; archived: boolean }>(`/admin/chadhava/items/${itemId}`);
  }
  adminListChadhavaOrders(filters?: { status?: string; eventId?: string }) {
    return this.get<{ orders: ChadhavaOrder[]; summary: ChadhavaOrdersSummary }>(
      `/admin/chadhava/orders${toQuery(filters)}`,
    );
  }
  adminChadhavaUploadVideo(orderId: string, data: { videoUrl: string; thumbnailUrl?: string }) {
    return this.post<ChadhavaOrder>(`/admin/chadhava/orders/${orderId}/video`, data);
  }
  adminChadhavaUploadVideoFile(orderId: string, file: Blob, filename = 'chadhava.mp4') {
    const form = new FormData();
    form.append('file', file, filename);
    return this.upload<ChadhavaOrder>(`/admin/chadhava/orders/${orderId}/video-file`, form);
  }
  /* Astrology */
  /** Pass a place slug, or lat/lng/tz for coordinates entered by hand. */
  panchang(params: { date?: string; place?: string; lat?: number; lng?: number; tz?: string; lang?: AstroLang }) {
    return this.get<PanchangDay>(`/astrology/panchang${toQuery(stringify(params))}`);
  }
  panchangMonth(params: { year: number; month: number; place?: string; lat?: number; lng?: number; tz?: string; lang?: AstroLang }) {
    return this.get<PanchangMonth>(`/astrology/panchang/month${toQuery(stringify(params))}`);
  }
  /** POST so birth details stay out of URLs and access logs. */
  kundli(birth: BirthInput, lang: AstroLang = 'en') {
    return this.post<Kundli>('/astrology/kundli', { birth, lang });
  }
  kundliChart(input: Partial<KundliChartRequest> & { birth: BirthInput }) {
    return this.post<KundliChart>('/astrology/kundli/chart', input);
  }
  /** Places for the place picker, biggest first. */
  findPlaces(q: string, limit = 10) {
    return this.get<PlaceMatch[]>(`/astrology/places${toQuery({ q, limit: String(limit) })}`);
  }
  kundliMatch(girl: BirthInput, boy: BirthInput, lang: AstroLang = 'en') {
    return this.post<KundliMatch>('/astrology/match', { girl, boy, lang });
  }
  rashifal(params?: { date?: string; lang?: AstroLang }) {
    return this.get<RashifalDay>(`/astrology/rashifal${toQuery(params)}`);
  }
  rashifalSign(sign: string, params?: { date?: string; lang?: AstroLang }) {
    return this.get<RashifalDay>(`/astrology/rashifal/${encodeURIComponent(sign)}${toQuery(params)}`);
  }
  myKundliProfiles() {
    return this.get<KundliProfile[]>('/astrology/profiles');
  }
  createKundliProfile(data: KundliProfileInput) {
    return this.post<KundliProfile>('/astrology/profiles', data);
  }
  updateKundliProfile(id: string, data: UpdateKundliProfileInput) {
    return this.patch<KundliProfile>(`/astrology/profiles/${id}`, data);
  }
  deleteKundliProfile(id: string) {
    return this.delete<{ ok: true }>(`/astrology/profiles/${id}`);
  }
}

/** Query values as strings, dropping the ones not set. */
function stringify(params: Record<string, string | number | undefined>) {
  const out: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(params)) out[k] = v === undefined ? undefined : String(v);
  return out;
}
