import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type DocumentData,
  type Timestamp,
} from 'firebase/firestore';
import { PRICING_PACKAGES } from '../data/companyData';
import { SERVICE_DIVISIONS } from '../data/servicesData';
import { sanitizeHttpUrl } from './authRedirect';
import { db, handleFirestoreError, OperationType } from './firebase';

export type AppRole = 'customer' | 'provider' | 'staff' | 'admin';

export interface FirestoreUserProfile {
  uid: string;
  email: string;
  fullName: string;
  phone: string;
  country: string;
  companyName: string;
  businessCategory: string;
  website: string;
  businessDescription: string;
  contactPreference: 'email' | 'phone' | 'whatsapp';
  isIndividual: boolean;
  role: AppRole;
  isActive: boolean;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface ServiceRecord {
  id: string;
  name: string;
  slug: string;
  categorySlug: string;
  categoryName: string;
  shortSummary: string;
  description: string;
  whoIsItFor: string;
  benefits: string[];
  deliverables: string[];
  requirements: string[];
  exclusions: string[];
  pricingModel: string;
  startingPriceLabel: string;
  estimatedDuration: string;
  countryAvailability: string[];
  relatedServiceSlugs: string[];
  officialReferences: Array<{ label: string; url: string }>;
  faqs: Array<{ question: string; answer: string }>;
  providerRequirement: string;
  lastReviewedDate: string;
  isPublished: boolean;
  updatedAt?: Timestamp | string;
}

export interface CategoryRecord {
  id: string;
  name: string;
  slug: string;
  code: string;
  cluster: string;
  description: string;
  sortOrder: number;
  isPublished: boolean;
}

export interface OrderRecord {
  id: string;
  ownerId: string;
  customerEmail: string;
  customerName: string;
  referenceCode: string;
  serviceSlug: string;
  serviceName: string;
  divisionSlug: string;
  packageName: string;
  country: string;
  budgetRange: string;
  preferredTimeline: string;
  projectBrief: string;
  additionalNotes: string;
  requestType: 'service_order' | 'formal_quote' | 'consultation' | 'project_brief';
  status: 'pending_review' | 'quoted' | 'approved' | 'in_progress' | 'completed' | 'cancelled';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface QuoteRecord {
  id: string;
  ownerId: string;
  orderId: string;
  referenceCode: string;
  title: string;
  scopeSummary: string;
  amountUsd: number;
  currency: string;
  estimatedDuration: string;
  status: 'draft' | 'sent' | 'approved' | 'rejected' | 'expired';
  clientNote: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ProjectRecord {
  id: string;
  ownerId: string;
  orderId: string;
  title: string;
  serviceName: string;
  summary: string;
  status: 'planning' | 'active' | 'review' | 'completed' | 'on_hold';
  progressPercent: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface MilestoneRecord {
  id: string;
  projectId: string;
  ownerId: string;
  title: string;
  dueDate: string;
  status: 'pending' | 'in_progress' | 'awaiting_approval' | 'completed';
}

export interface MessageRecord {
  id: string;
  ownerId: string;
  senderId: string;
  senderName: string;
  senderRole: 'customer' | 'staff' | 'admin';
  subject: string;
  body: string;
  createdAt?: Timestamp;
}

export interface NotificationRecord {
  id: string;
  recipientId: string;
  title: string;
  body: string;
  linkPath: string;
  isRead: boolean;
  createdAt?: Timestamp;
}

export interface InvoiceRecord {
  id: string;
  ownerId: string;
  invoiceNumber: string;
  description: string;
  amountUsd: number;
  currency: string;
  dueDate: string;
  status: 'unpaid' | 'partial' | 'paid' | 'void';
  createdAt?: Timestamp;
}

export interface PaymentRecord {
  id: string;
  ownerId: string;
  invoiceId: string;
  amountUsd: number;
  currency: string;
  method: string;
  reference: string;
  notes: string;
  status: 'pending_verification' | 'verified' | 'rejected';
  createdAt?: Timestamp;
}

export interface SupportTicketRecord {
  id: string;
  ownerId: string;
  subject: string;
  category: string;
  priority: 'low' | 'medium' | 'high';
  description: string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  adminReply: string;
  createdAt?: Timestamp;
}

export interface DocumentRecord {
  id: string;
  ownerId: string;
  projectId: string;
  fileName: string;
  category: string;
  fileUrl: string;
  notes: string;
  createdAt?: Timestamp;
}

export interface ReviewRecord {
  id: string;
  ownerId: string;
  authorName: string;
  serviceSlug: string;
  rating: number;
  comment: string;
  status: 'pending_review' | 'published' | 'hidden';
  createdAt?: Timestamp;
}

export interface ProviderRecord {
  id: string;
  userId: string;
  displayName: string;
  specialty: string;
  country: string;
  bio: string;
  credentialsSummary: string;
  verificationStatus: 'pending' | 'verified' | 'suspended';
  isPublic: boolean;
}

export interface SiteContentRecord {
  id: string;
  key: string;
  title: string;
  body: string;
}

function clamp(val: unknown, max: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().replace(/\0/g, '').slice(0, max);
}

function makeDocId(prefix: string): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}-${Date.now().toString(36)}-${hex}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function makeRef(prefix: string): string {
  const bytes = new Uint8Array(3);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  return `${prefix}-${hex}`;
}

export function slugify(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

export function formatFirestoreDate(val: unknown): string {
  if (!val) return '—';
  if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toLocaleDateString();
  }
  const d = new Date(String(val));
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString();
}

function mapDocs<T>(snapDocs: Array<{ id: string; data: () => DocumentData }>): T[] {
  return snapDocs.map((d) => ({ id: d.id, ...d.data() }) as T);
}

// -----------------------------------------------------------------------------
// USERS & ADMIN CHECK
// -----------------------------------------------------------------------------
export async function checkAdminDocExists(uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function getUserProfile(uid: string): Promise<FirestoreUserProfile | null> {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as FirestoreUserProfile;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }
}

export async function createInitialUserProfile(params: {
  uid: string;
  email: string;
  fullName: string;
  phone?: string;
  country?: string;
  companyName?: string;
  businessCategory?: string;
  website?: string;
  isIndividual?: boolean;
}): Promise<FirestoreUserProfile> {
  const path = `users/${params.uid}`;
  const payload = {
    uid: params.uid,
    email: clamp(params.email, 160).toLowerCase(),
    fullName: clamp(params.fullName || params.email.split('@')[0] || 'Customer', 140),
    phone: clamp(params.phone ?? '', 40),
    country: clamp(params.country ?? '', 100),
    companyName: clamp(params.companyName ?? '', 140),
    businessCategory: clamp(params.businessCategory ?? '', 120),
    website: sanitizeHttpUrl(params.website),
    businessDescription: '',
    contactPreference: 'email' as const,
    isIndividual: Boolean(params.isIndividual ?? true),
    role: 'customer' as const, // Strict: never self-assign privileged roles
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', params.uid), payload);
    return { ...payload, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateOwnUserProfile(
  uid: string,
  updates: Partial<{
    fullName: string;
    phone: string;
    country: string;
    companyName: string;
    businessCategory: string;
    website: string;
    businessDescription: string;
    contactPreference: 'email' | 'phone' | 'whatsapp';
    isIndividual: boolean;
  }>
) {
  const path = `users/${uid}`;
  const pref =
    updates.contactPreference === 'phone' || updates.contactPreference === 'whatsapp'
      ? updates.contactPreference
      : 'email';
  try {
    await updateDoc(doc(db, 'users', uid), {
      fullName: clamp(updates.fullName ?? 'Customer', 140) || 'Customer',
      phone: clamp(updates.phone ?? '', 40),
      country: clamp(updates.country ?? '', 100),
      companyName: clamp(updates.companyName ?? '', 140),
      businessCategory: clamp(updates.businessCategory ?? '', 120),
      website: sanitizeHttpUrl(updates.website),
      businessDescription: clamp(updates.businessDescription ?? '', 1500),
      contactPreference: pref,
      isIndividual: Boolean(updates.isIndividual),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function adminUpdateUserRole(uid: string, role: AppRole, isActive: boolean) {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      role,
      isActive,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function listAllUsers(): Promise<FirestoreUserProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(100)));
    return snap.docs.map((d) => d.data() as FirestoreUserProfile);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

// -----------------------------------------------------------------------------
// ORDERS
// -----------------------------------------------------------------------------
export async function createOrder(params: {
  ownerId: string;
  customerEmail: string;
  customerName: string;
  serviceSlug: string;
  serviceName: string;
  divisionSlug: string;
  packageName?: string;
  country?: string;
  budgetRange?: string;
  preferredTimeline?: string;
  projectBrief: string;
  additionalNotes?: string;
  requestType: 'service_order' | 'formal_quote' | 'consultation' | 'project_brief';
}): Promise<{ id: string; referenceCode: string }> {
  const id = makeDocId('ord');
  const referenceCode = makeRef('BHG');
  try {
    await setDoc(doc(db, 'orders', id), {
      ownerId: params.ownerId,
      customerEmail: clamp(params.customerEmail, 160).toLowerCase(),
      customerName: clamp(params.customerName, 140),
      referenceCode,
      serviceSlug: clamp(params.serviceSlug, 140),
      serviceName: clamp(params.serviceName, 160),
      divisionSlug: clamp(params.divisionSlug, 120),
      packageName: clamp(params.packageName ?? '', 120),
      country: clamp(params.country ?? 'Global', 100),
      budgetRange: clamp(params.budgetRange ?? '', 100),
      preferredTimeline: clamp(params.preferredTimeline ?? '', 100),
      projectBrief: clamp(params.projectBrief, 3000),
      additionalNotes: clamp(params.additionalNotes ?? '', 1500),
      requestType: params.requestType,
      status: 'pending_review',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    // Create account notification confirming receipt
    await createNotification({
      recipientId: params.ownerId,
      title: `Order received: ${referenceCode}`,
      body: `We received your request for ${params.serviceName}. Our team will review your brief and respond with a scope confirmation.`,
      linkPath: '/dashboard/orders',
    }).catch(() => {});
    return { id, referenceCode };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `orders/${id}`);
  }
}

export async function listMyOrders(uid: string): Promise<OrderRecord[]> {
  try {
    const q = query(
      collection(db, 'orders'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return mapDocs<OrderRecord>(snap.docs);
  } catch {
    // Fallback without orderBy if composite index isn't built yet
    try {
      const snap = await getDocs(query(collection(db, 'orders'), where('ownerId', '==', uid), limit(50)));
      return mapDocs<OrderRecord>(snap.docs);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'orders');
    }
  }
}

export async function listAllOrders(): Promise<OrderRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'orders'), limit(100)));
    return mapDocs<OrderRecord>(snap.docs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'orders');
  }
}

export async function cancelOwnOrder(orderId: string) {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function adminUpdateOrderStatus(orderId: string, status: OrderRecord['status']) {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
  }
}

// -----------------------------------------------------------------------------
// QUOTES
// -----------------------------------------------------------------------------
export async function listMyQuotes(uid: string): Promise<QuoteRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'quotes'), where('ownerId', '==', uid), limit(50)));
    return mapDocs<QuoteRecord>(snap.docs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'quotes');
  }
}

export async function listAllQuotes(): Promise<QuoteRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'quotes'), limit(100)));
    return mapDocs<QuoteRecord>(snap.docs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'quotes');
  }
}

export async function adminCreateQuote(params: {
  ownerId: string;
  orderId?: string;
  title: string;
  scopeSummary: string;
  amountUsd: number;
  currency?: string;
  estimatedDuration?: string;
}) {
  const id = makeDocId('qt');
  const referenceCode = makeRef('QT');
  try {
    await setDoc(doc(db, 'quotes', id), {
      ownerId: params.ownerId,
      orderId: clamp(params.orderId ?? '', 128),
      referenceCode,
      title: clamp(params.title, 180),
      scopeSummary: clamp(params.scopeSummary, 3000),
      amountUsd: Math.max(0, Number(params.amountUsd) || 0),
      currency: clamp(params.currency ?? 'USD', 10) || 'USD',
      estimatedDuration: clamp(params.estimatedDuration ?? '', 100),
      status: 'sent',
      clientNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id, referenceCode };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `quotes/${id}`);
  }
}

export async function respondToQuote(quoteId: string, status: 'approved' | 'rejected', clientNote: string) {
  try {
    await updateDoc(doc(db, 'quotes', quoteId), {
      status,
      clientNote: clamp(clientNote, 1000),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `quotes/${quoteId}`);
  }
}

// -----------------------------------------------------------------------------
// PROJECTS & MILESTONES
// -----------------------------------------------------------------------------
export async function listMyProjects(uid: string): Promise<ProjectRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'projects'), where('ownerId', '==', uid), limit(50)));
    return mapDocs<ProjectRecord>(snap.docs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'projects');
  }
}

export async function listAllProjects(): Promise<ProjectRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'projects'), limit(100)));
    return mapDocs<ProjectRecord>(snap.docs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'projects');
  }
}

export async function adminCreateProject(params: {
  ownerId: string;
  orderId?: string;
  title: string;
  serviceName: string;
  summary: string;
}) {
  const id = makeDocId('prj');
  try {
    await setDoc(doc(db, 'projects', id), {
      ownerId: params.ownerId,
      orderId: clamp(params.orderId ?? '', 128),
      title: clamp(params.title, 180),
      serviceName: clamp(params.serviceName, 160),
      summary: clamp(params.summary, 2000),
      status: 'active',
      progressPercent: 10,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `projects/${id}`);
  }
}

export async function adminUpdateProject(
  projectId: string,
  updates: { status: ProjectRecord['status']; progressPercent: number }
) {
  try {
    await updateDoc(doc(db, 'projects', projectId), {
      status: updates.status,
      progressPercent: Math.max(0, Math.min(100, Math.round(updates.progressPercent))),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `projects/${projectId}`);
  }
}

// -----------------------------------------------------------------------------
// MESSAGES & NOTIFICATIONS
// -----------------------------------------------------------------------------
export async function listMyMessages(uid: string): Promise<MessageRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'customerMessages'), where('ownerId', '==', uid), limit(100))
    );
    return mapDocs<MessageRecord>(snap.docs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'customerMessages');
  }
}

export async function sendMessage(params: {
  ownerId: string;
  senderId: string;
  senderName: string;
  senderRole: 'customer' | 'staff' | 'admin';
  subject: string;
  body: string;
}) {
  const id = makeDocId('msg');
  try {
    await setDoc(doc(db, 'customerMessages', id), {
      ownerId: params.ownerId,
      senderId: params.senderId,
      senderName: clamp(params.senderName, 140),
      senderRole: params.senderRole,
      subject: clamp(params.subject, 180),
      body: clamp(params.body, 3000),
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `customerMessages/${id}`);
  }
}

export async function listMyNotifications(uid: string): Promise<NotificationRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'notifications'), where('recipientId', '==', uid), limit(50))
    );
    return mapDocs<NotificationRecord>(snap.docs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'notifications');
  }
}

export async function createNotification(params: {
  recipientId: string;
  title: string;
  body: string;
  linkPath?: string;
}) {
  const id = makeDocId('ntf');
  try {
    await setDoc(doc(db, 'notifications', id), {
      recipientId: params.recipientId,
      title: clamp(params.title, 160),
      body: clamp(params.body, 600),
      linkPath: clamp(params.linkPath ?? '/dashboard', 200),
      isRead: false,
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `notifications/${id}`);
  }
}

export async function markNotificationRead(notificationId: string) {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), {
      isRead: true,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

// -----------------------------------------------------------------------------
// INVOICES, PAYMENTS & DOCUMENTS
// -----------------------------------------------------------------------------
export async function listMyInvoices(uid: string): Promise<InvoiceRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'invoices'), where('ownerId', '==', uid), limit(50)));
    return mapDocs<InvoiceRecord>(snap.docs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'invoices');
  }
}

export async function listAllInvoices(): Promise<InvoiceRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'invoices'), limit(100)));
    return mapDocs<InvoiceRecord>(snap.docs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'invoices');
  }
}

export async function adminCreateInvoice(params: {
  ownerId: string;
  description: string;
  amountUsd: number;
  currency?: string;
  dueDate?: string;
}) {
  const id = makeDocId('inv');
  const invoiceNumber = makeRef('INV');
  try {
    await setDoc(doc(db, 'invoices', id), {
      ownerId: params.ownerId,
      invoiceNumber,
      description: clamp(params.description, 600),
      amountUsd: Math.max(0, Number(params.amountUsd) || 0),
      currency: clamp(params.currency ?? 'USD', 10) || 'USD',
      dueDate: clamp(params.dueDate ?? '', 40),
      status: 'unpaid',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id, invoiceNumber };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `invoices/${id}`);
  }
}

export async function listMyPayments(uid: string): Promise<PaymentRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'payments'), where('ownerId', '==', uid), limit(50)));
    return mapDocs<PaymentRecord>(snap.docs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'payments');
  }
}

export async function submitPaymentReference(params: {
  ownerId: string;
  invoiceId?: string;
  amountUsd: number;
  currency?: string;
  method: string;
  reference: string;
  notes?: string;
}) {
  const id = makeDocId('pay');
  try {
    await setDoc(doc(db, 'payments', id), {
      ownerId: params.ownerId,
      invoiceId: clamp(params.invoiceId ?? '', 128),
      amountUsd: Math.max(0.01, Number(params.amountUsd) || 0.01),
      currency: clamp(params.currency ?? 'USD', 10) || 'USD',
      method: clamp(params.method, 60),
      reference: clamp(params.reference, 120),
      notes: clamp(params.notes ?? '', 600),
      status: 'pending_verification',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `payments/${id}`);
  }
}

export async function listMyDocuments(uid: string): Promise<DocumentRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'documents'), where('ownerId', '==', uid), limit(50)));
    return mapDocs<DocumentRecord>(snap.docs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'documents');
  }
}

export async function addDocumentReference(params: {
  ownerId: string;
  projectId?: string;
  fileName: string;
  category: string;
  fileUrl: string;
  notes?: string;
}) {
  const id = makeDocId('doc');
  try {
    await setDoc(doc(db, 'documents', id), {
      ownerId: params.ownerId,
      projectId: clamp(params.projectId ?? '', 128),
      fileName: clamp(params.fileName, 180),
      category: clamp(params.category, 60),
      fileUrl: sanitizeHttpUrl(params.fileUrl),
      notes: clamp(params.notes ?? '', 600),
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `documents/${id}`);
  }
}

// -----------------------------------------------------------------------------
// SUPPORT TICKETS
// -----------------------------------------------------------------------------
export async function listMySupportTickets(uid: string): Promise<SupportTicketRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'supportTickets'), where('ownerId', '==', uid), limit(50))
    );
    return mapDocs<SupportTicketRecord>(snap.docs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'supportTickets');
  }
}

export async function listAllSupportTickets(): Promise<SupportTicketRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'supportTickets'), limit(100)));
    return mapDocs<SupportTicketRecord>(snap.docs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'supportTickets');
  }
}

export async function createSupportTicket(params: {
  ownerId: string;
  subject: string;
  category: string;
  priority: 'low' | 'medium' | 'high';
  description: string;
}) {
  const id = makeDocId('tkt');
  try {
    await setDoc(doc(db, 'supportTickets', id), {
      ownerId: params.ownerId,
      subject: clamp(params.subject, 180),
      category: clamp(params.category, 80),
      priority: params.priority,
      description: clamp(params.description, 2500),
      status: 'open',
      adminReply: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `supportTickets/${id}`);
  }
}

export async function adminReplySupportTicket(
  ticketId: string,
  status: SupportTicketRecord['status'],
  adminReply: string
) {
  try {
    await updateDoc(doc(db, 'supportTickets', ticketId), {
      status,
      adminReply: clamp(adminReply, 2000),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `supportTickets/${ticketId}`);
  }
}

// -----------------------------------------------------------------------------
// CATALOG: SERVICES, CATEGORIES, PROVIDERS, REVIEWS, SITE CONTENT
// -----------------------------------------------------------------------------
export async function listPublishedServices(): Promise<ServiceRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'services'), where('isPublished', '==', true), limit(100))
    );
    return mapDocs<ServiceRecord>(snap.docs);
  } catch {
    return [];
  }
}

export async function listAllServicesAdmin(): Promise<ServiceRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'services'), limit(100)));
    return mapDocs<ServiceRecord>(snap.docs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'services');
  }
}

export async function upsertServiceAdmin(service: Omit<ServiceRecord, 'id' | 'updatedAt'> & { id?: string }) {
  const cleanSlug = slugify(service.slug || service.name);
  const id = (service.id && /^[a-zA-Z0-9_-]+$/.test(service.id) ? service.id : cleanSlug).slice(0, 128);
  try {
    await setDoc(doc(db, 'services', id), {
      name: clamp(service.name, 160),
      slug: cleanSlug,
      categorySlug: clamp(service.categorySlug, 120),
      categoryName: clamp(service.categoryName, 140),
      shortSummary: clamp(service.shortSummary, 400),
      description: clamp(service.description, 4000),
      whoIsItFor: clamp(service.whoIsItFor, 800),
      benefits: service.benefits.slice(0, 20).map((b) => clamp(b, 400)),
      deliverables: service.deliverables.slice(0, 20).map((b) => clamp(b, 400)),
      requirements: service.requirements.slice(0, 20).map((b) => clamp(b, 400)),
      exclusions: service.exclusions.slice(0, 20).map((b) => clamp(b, 400)),
      pricingModel: clamp(service.pricingModel, 120),
      startingPriceLabel: clamp(service.startingPriceLabel, 120),
      estimatedDuration: clamp(service.estimatedDuration, 120),
      countryAvailability: service.countryAvailability.slice(0, 80).map((c) => clamp(c, 100)),
      relatedServiceSlugs: service.relatedServiceSlugs.slice(0, 15).map((s) => clamp(s, 140)),
      officialReferences: service.officialReferences.slice(0, 15),
      faqs: service.faqs.slice(0, 20),
      providerRequirement: clamp(service.providerRequirement, 300),
      lastReviewedDate: clamp(service.lastReviewedDate, 40),
      isPublished: Boolean(service.isPublished),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `services/${id}`);
  }
}

export async function deleteServiceAdmin(id: string) {
  try {
    await deleteDoc(doc(db, 'services', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `services/${id}`);
  }
}

export async function listAllCategoriesAdmin(): Promise<CategoryRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'serviceCategories'), limit(100)));
    return mapDocs<CategoryRecord>(snap.docs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'serviceCategories');
  }
}

export async function listAllProvidersAdmin(): Promise<ProviderRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'providers'), limit(100)));
    return mapDocs<ProviderRecord>(snap.docs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'providers');
  }
}

export async function listAllReviewsAdmin(): Promise<ReviewRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'reviews'), limit(100)));
    return mapDocs<ReviewRecord>(snap.docs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'reviews');
  }
}

export async function adminModerateReview(id: string, status: ReviewRecord['status']) {
  try {
    await updateDoc(doc(db, 'reviews', id), { status });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reviews/${id}`);
  }
}

export async function listSiteContent(): Promise<SiteContentRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'siteContent'), limit(50)));
    return mapDocs<SiteContentRecord>(snap.docs);
  } catch {
    return [];
  }
}

export async function adminSaveSiteContent(key: string, title: string, body: string) {
  const safeKey = key.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
  try {
    await setDoc(doc(db, 'siteContent', safeKey), {
      key: safeKey,
      title: clamp(title, 180),
      body: clamp(body, 4000),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `siteContent/${safeKey}`);
  }
}

/**
 * Explicit admin-only catalog sync (never runs automatically on mount!).
 * Seeds a concise initial snapshot of core categories, services, and packages into Firestore.
 */
export async function seedInitialCatalogAdmin(): Promise<{ categories: number; services: number; packages: number }> {
  const today = new Date().toISOString().slice(0, 10);
  let catCount = 0;
  let svcCount = 0;
  let pkgCount = 0;

  for (let i = 0; i < SERVICE_DIVISIONS.slice(0, 10).length; i++) {
    const div = SERVICE_DIVISIONS[i];
    await setDoc(doc(db, 'serviceCategories', div.slug), {
      name: clamp(div.name, 140),
      slug: div.slug,
      code: div.code,
      cluster: clamp(div.cluster, 100),
      description: clamp(div.tagline, 1200),
      sortOrder: i,
      isPublished: true,
      updatedAt: serverTimestamp(),
    });
    catCount += 1;

    await upsertServiceAdmin({
      id: div.slug,
      name: div.name,
      slug: div.slug,
      categorySlug: div.slug,
      categoryName: div.cluster,
      shortSummary: div.tagline,
      description: div.description,
      whoIsItFor: div.idealFor.join(', '),
      benefits: div.features.slice(0, 8),
      deliverables: div.deliverables.slice(0, 8),
      requirements: [
        'Clear project brief or service objective submitted via authenticated portal',
        'Relevant brand assets, drafts, or official reference numbers where applicable',
        'Authorized stakeholder approval at key milestones (no passwords required)',
      ],
      exclusions: [
        'Third-party advertising budgets, domain fees, or government filing charges billed directly',
        'Regulated legal, tax filing, or immigration representation unless assigned to a licensed professional',
      ],
      pricingModel: div.pricingModel,
      startingPriceLabel: div.startingSampleRate,
      estimatedDuration: div.estimatedDuration,
      countryAvailability: ['Worldwide', 'Kenya', 'United Kingdom', 'United States', 'Canada', 'Australia', 'UAE'],
      relatedServiceSlugs: [],
      officialReferences: [],
      faqs: div.faq.slice(0, 6),
      providerRequirement: 'Delivered by BusinessHub Global specialists or verified independent professionals.',
      lastReviewedDate: today,
      isPublished: true,
    });
    svcCount += 1;
  }

  for (const pkg of PRICING_PACKAGES.slice(0, 4)) {
    const slug = slugify(pkg.name);
    await setDoc(doc(db, 'servicePackages', slug), {
      name: clamp(pkg.name, 120),
      slug,
      audience: clamp(pkg.audience, 160),
      priceLabel: clamp(pkg.samplePrice, 80),
      billingModel: clamp(`${pkg.model} · ${pkg.billingNote}`, 80),
      summary: clamp(pkg.description, 600),
      highlights: pkg.features.slice(0, 10).map((h) => clamp(h, 400)),
      isPublished: true,
      updatedAt: serverTimestamp(),
    });
    pkgCount += 1;
  }

  return { categories: catCount, services: svcCount, packages: pkgCount };
}
