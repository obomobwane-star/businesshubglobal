import {
  Briefcase,
  Database,
  FileText,
  Globe,
  HelpCircle,
  Home,
  Layers,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  ShoppingBag,
  Star,
  Trash2,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { StatusText } from '../../components/StatusText';
import { useAuth } from '../../lib/authContext';
import { formatUserFriendlyFirestoreError } from '../../lib/firebase';
import {
  adminCreateInvoice,
  adminCreateProject,
  adminCreateQuote,
  adminModerateReview,
  adminReplySupportTicket,
  adminSaveSiteContent,
  adminUpdateOrderStatus,
  adminUpdateProject,
  adminUpdateUserRole,
  deleteServiceAdmin,
  formatFirestoreDate,
  listAllCategoriesAdmin,
  listAllInvoices,
  listAllOrders,
  listAllProjects,
  listAllProvidersAdmin,
  listAllQuotes,
  listAllReviewsAdmin,
  listAllServicesAdmin,
  listAllSupportTickets,
  listAllUsers,
  listSiteContent,
  seedInitialCatalogAdmin,
  upsertServiceAdmin,
  type AppRole,
  type CategoryRecord,
  type FirestoreUserProfile,
  type InvoiceRecord,
  type OrderRecord,
  type ProjectRecord,
  type ProviderRecord,
  type QuoteRecord,
  type ReviewRecord,
  type ServiceRecord,
  type SiteContentRecord,
  type SupportTicketRecord,
} from '../../lib/firestoreService';

interface AdminPortalPageProps {
  onNavigateSite: (path: string) => void;
  initialTab?: string;
}

const ADMIN_TABS = [
  { id: 'overview', label: 'Overview', icon: Home },
  { id: 'orders', label: 'Orders', icon: ShoppingBag },
  { id: 'quotes', label: 'Quotes', icon: FileText },
  { id: 'projects', label: 'Projects', icon: Briefcase },
  { id: 'services', label: 'Services', icon: Layers },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'providers', label: 'Providers', icon: Globe },
  { id: 'reviews', label: 'Reviews', icon: Star },
  { id: 'support', label: 'Support', icon: HelpCircle },
  { id: 'content', label: 'Site Content', icon: Database },
] as const;

export function AdminPortalPage({ onNavigateSite, initialTab = 'overview' }: AdminPortalPageProps) {
  const { user, profile, loading, isAdmin, isStaff, signOutUser } = useAuth();
  const [activeTab, setActiveTab] = useState(
    ADMIN_TABS.some((t) => t.id === initialTab) ? initialTab : 'overview'
  );
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const [users, setUsers] = useState<FirestoreUserProfile[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [quotes, setQuotes] = useState<QuoteRecord[]>([]);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [services, setServices] = useState<ServiceRecord[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [providers, setProviders] = useState<ProviderRecord[]>([]);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [tickets, setTickets] = useState<SupportTicketRecord[]>([]);
  const [siteContent, setSiteContent] = useState<SiteContentRecord[]>([]);

  // Forms
  const [svcName, setSvcName] = useState('');
  const [svcCategory, setSvcCategory] = useState('Digital Business Services');
  const [svcSummary, setSvcSummary] = useState('');
  const [svcDesc, setSvcDesc] = useState('');
  const [svcPriceModel, setSvcPriceModel] = useState('Fixed Project or Custom Quote');
  const [svcStarting, setSvcStarting] = useState('Custom assessment');
  const [svcDuration, setSvcDuration] = useState('2 – 6 weeks');

  const [qtOwnerId, setQtOwnerId] = useState('');
  const [qtOrderId, setQtOrderId] = useState('');
  const [qtTitle, setQtTitle] = useState('');
  const [qtScope, setQtScope] = useState('');
  const [qtAmount, setQtAmount] = useState('950');

  const [invOwnerId, setInvOwnerId] = useState('');
  const [invDesc, setInvDesc] = useState('');
  const [invAmount, setInvAmount] = useState('500');

  const [contentKey, setContentKey] = useState('homepage_notice');
  const [contentTitle, setContentTitle] = useState('');
  const [contentBody, setContentBody] = useState('');

  const [ticketReplies, setTicketReplies] = useState<Record<string, string>>({});

  const showToast = useCallback((kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
    setTimeout(() => setToast(null), 5000);
  }, []);

  useEffect(() => {
    if (!loading && !user) {
      onNavigateSite('/login?next=/admin');
    } else if (!loading && user && !isAdmin && !isStaff) {
      onNavigateSite('/dashboard');
    }
  }, [loading, user, isAdmin, isStaff, onNavigateSite]);

  const loadAll = useCallback(async () => {
    if (!user || (!isAdmin && !isStaff)) return;
    try {
      const [u, o, q, p, inv, s, c, prov, rev, t, sc] = await Promise.all([
        listAllUsers().catch(() => []),
        listAllOrders().catch(() => []),
        listAllQuotes().catch(() => []),
        listAllProjects().catch(() => []),
        listAllInvoices().catch(() => []),
        listAllServicesAdmin().catch(() => []),
        listAllCategoriesAdmin().catch(() => []),
        listAllProvidersAdmin().catch(() => []),
        listAllReviewsAdmin().catch(() => []),
        listAllSupportTickets().catch(() => []),
        listSiteContent().catch(() => []),
      ]);
      setUsers(u);
      setOrders(o);
      setQuotes(q);
      setProjects(p);
      setInvoices(inv);
      setServices(s);
      setCategories(c);
      setProviders(prov);
      setReviews(rev);
      setTickets(t);
      setSiteContent(sc);
      if (!qtOwnerId && u.length > 0) setQtOwnerId(u[0].uid);
      if (!invOwnerId && u.length > 0) setInvOwnerId(u[0].uid);
    } catch (err) {
      showToast('err', formatUserFriendlyFirestoreError(err));
    }
  }, [user, isAdmin, isStaff, qtOwnerId, invOwnerId, showToast]);

  useEffect(() => {
    if (user && (isAdmin || isStaff)) {
      void loadAll();
    }
  }, [user, isAdmin, isStaff, loadAll]);

  function selectTab(id: string) {
    setActiveTab(id);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', id === 'overview' ? '/admin' : `/admin/${id}`);
    }
  }

  if (loading || !user || (!isAdmin && !isStaff)) {
    return (
      <div className="min-h-screen bg-[#F8FAFF] flex items-center justify-center p-8 text-sm text-[#64748B]">
        <div className="text-center space-y-2">
          <Lock className="w-5 h-5 text-[#0756D8] mx-auto" aria-hidden="true" />
          <p>{loading ? 'Verifying administrator permissions...' : 'Redirecting...'}</p>
        </div>
      </div>
    );
  }

  const inputClass =
    'w-full rounded-md border border-[#E3E9F3] bg-white px-3.5 py-2.5 text-sm text-[#172033] placeholder:text-[#64748B] focus:border-[#0756D8] focus:outline-none focus:ring-2 focus:ring-[#0756D8]/15';

  async function handleSeedCatalog() {
    setBusy(true);
    try {
      const res = await seedInitialCatalogAdmin();
      showToast(
        'ok',
        `Seeded ${res.categories} categories, ${res.services} services, and ${res.packages} packages into Firestore.`
      );
      await loadAll();
    } catch (err) {
      showToast('err', formatUserFriendlyFirestoreError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateService(e: FormEvent) {
    e.preventDefault();
    if (svcName.trim().length < 2 || svcSummary.trim().length < 10 || svcDesc.trim().length < 20) {
      showToast('err', 'Please provide a service name, summary (10+ chars), and description (20+ chars).');
      return;
    }
    setBusy(true);
    try {
      await upsertServiceAdmin({
        name: svcName.trim(),
        slug: svcName.trim(),
        categorySlug: svcCategory.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        categoryName: svcCategory.trim(),
        shortSummary: svcSummary.trim(),
        description: svcDesc.trim(),
        whoIsItFor: 'Businesses, founders, and individuals seeking structured support.',
        benefits: ['Clear deliverables and written scope before work begins'],
        deliverables: ['Completed service package handed over in customer dashboard'],
        requirements: ['Project brief submitted via authenticated portal'],
        exclusions: ['Third-party fees and regulated legal representation unless assigned'],
        pricingModel: svcPriceModel.trim(),
        startingPriceLabel: svcStarting.trim(),
        estimatedDuration: svcDuration.trim(),
        countryAvailability: ['Worldwide'],
        relatedServiceSlugs: [],
        officialReferences: [],
        faqs: [],
        providerRequirement: 'BusinessHub Global specialist or verified provider.',
        lastReviewedDate: new Date().toISOString().slice(0, 10),
        isPublished: true,
      });
      setSvcName('');
      setSvcSummary('');
      setSvcDesc('');
      showToast('ok', 'Service published to Firestore.');
      await loadAll();
    } catch (err) {
      showToast('err', formatUserFriendlyFirestoreError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateQuote(e: FormEvent) {
    e.preventDefault();
    if (!qtOwnerId || !qtTitle.trim() || qtScope.trim().length < 10) {
      showToast('err', 'Select a customer and provide a title and scope summary.');
      return;
    }
    setBusy(true);
    try {
      await adminCreateQuote({
        ownerId: qtOwnerId,
        orderId: qtOrderId,
        title: qtTitle.trim(),
        scopeSummary: qtScope.trim(),
        amountUsd: Number(qtAmount) || 0,
      });
      setQtTitle('');
      setQtScope('');
      setQtOrderId('');
      showToast('ok', 'Formal quote issued to customer.');
      await loadAll();
    } catch (err) {
      showToast('err', formatUserFriendlyFirestoreError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateInvoice(e: FormEvent) {
    e.preventDefault();
    if (!invOwnerId || !invDesc.trim()) return;
    setBusy(true);
    try {
      await adminCreateInvoice({
        ownerId: invOwnerId,
        description: invDesc.trim(),
        amountUsd: Number(invAmount) || 0,
      });
      setInvDesc('');
      showToast('ok', 'Invoice issued.');
      await loadAll();
    } catch (err) {
      showToast('err', formatUserFriendlyFirestoreError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveContent(e: FormEvent) {
    e.preventDefault();
    if (!contentKey.trim() || !contentTitle.trim()) return;
    setBusy(true);
    try {
      await adminSaveSiteContent(contentKey.trim(), contentTitle.trim(), contentBody.trim());
      showToast('ok', 'Site content updated.');
      await loadAll();
    } catch (err) {
      showToast('err', formatUserFriendlyFirestoreError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex bg-[#F8FAFF] text-[#172033]">
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-[#102A72] text-white">
        <div aria-hidden="true" className="h-[3px] bh-brand-bar" />
        <div className="p-5 border-b border-white/15">
          <button
            type="button"
            onClick={() => onNavigateSite('/')}
            className="font-display text-lg font-bold text-white cursor-pointer"
          >
            BusinessHub <span className="text-pink-200">Admin</span>
          </button>
          <p className="text-xs text-blue-100/75 mt-1 truncate">{profile?.email || user.email}</p>
        </div>

        <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
          {ADMIN_TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => selectTab(t.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                  active ? 'bg-white/15 text-white' : 'text-blue-100/75 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                {t.label}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/15 space-y-1">
          <button
            type="button"
            onClick={() => onNavigateSite('/dashboard')}
            className="w-full py-2 px-3 text-xs font-semibold rounded-md bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            Customer Dashboard
          </button>
          <button
            type="button"
            onClick={() => void signOutUser().then(() => onNavigateSite('/'))}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 text-xs text-blue-100/80 hover:text-white cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Log out
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-[#E3E9F3] px-5 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#64748B]">Admin Console · Firebase Firestore</p>
            <h1 className="font-display text-xl font-bold text-[#102A72]">
              {ADMIN_TABS.find((t) => t.id === activeTab)?.label || 'Overview'}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void loadAll()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md border border-[#E3E9F3] text-[#102A72] hover:border-[#0756D8] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => onNavigateSite('/')}
              className="px-3.5 py-2 text-xs font-semibold rounded-md bg-[#0756D8] text-white hover:bg-[#102A72] cursor-pointer"
            >
              View Site
            </button>
          </div>
        </header>

        <main className="p-5 sm:p-8 max-w-6xl w-full space-y-6">
          {toast && (
            <div
              role="status"
              className={`rounded-md border px-4 py-3 text-sm ${
                toast.kind === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-red-200 bg-red-50 text-red-800'
              }`}
            >
              {toast.text}
            </div>
          )}

          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Registered Users', value: users.length },
                  { label: 'Customer Orders', value: orders.length },
                  { label: 'Firestore Services', value: services.length },
                  { label: 'Support Tickets', value: tickets.length },
                ].map((kpi) => (
                  <div key={kpi.label} className="bg-white border border-[#E3E9F3] rounded-xl p-5">
                    <p className="text-xs text-[#64748B]">{kpi.label}</p>
                    <p className="font-display text-2xl font-bold text-[#102A72] tabular-nums mt-1">
                      {kpi.value}
                    </p>
                  </div>
                ))}
              </div>

              {isAdmin && (
                <div className="bg-white border border-[#E3E9F3] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h2 className="font-display text-lg font-bold text-[#102A72]">
                      Initialize Firestore Service Catalog
                    </h2>
                    <p className="text-sm text-[#64748B]">
                      Sync the core categories, services, and packages into Firestore so you can manage them live without editing source code.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleSeedCatalog}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-md bg-[#E60073] text-white hover:bg-[#7616B8] cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    {busy ? 'Syncing...' : 'Sync Core Catalog'}
                  </button>
                </div>
              )}

              <div className="bg-white border border-[#E3E9F3] rounded-xl p-6">
                <h2 className="font-display text-lg font-bold text-[#102A72] mb-3">
                  Catalog Snapshot
                </h2>
                <p className="text-sm text-[#64748B]">
                  Categories in Firestore: <strong className="text-[#102A72] tabular-nums">{categories.length}</strong> ·
                  Services: <strong className="text-[#102A72] tabular-nums">{services.length}</strong> ·
                  Quotes: <strong className="text-[#102A72] tabular-nums">{quotes.length}</strong> ·
                  Invoices: <strong className="text-[#102A72] tabular-nums">{invoices.length}</strong>
                </p>
              </div>
            </div>
          )}

          {activeTab === 'orders' && (
            <div className="bg-white border border-[#E3E9F3] rounded-xl overflow-hidden">
              <div className="p-5 border-b border-[#E3E9F3]">
                <h2 className="font-display text-lg font-bold text-[#102A72]">Customer Orders</h2>
              </div>
              {orders.length === 0 ? (
                <p className="p-8 text-sm text-[#64748B]">No orders submitted yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[#F8FAFF] text-xs text-[#64748B] border-b border-[#E3E9F3]">
                      <tr>
                        <th className="px-4 py-3">Ref</th>
                        <th className="px-4 py-3">Customer</th>
                        <th className="px-4 py-3">Service</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E3E9F3]">
                      {orders.map((o) => (
                        <tr key={o.id}>
                          <td className="px-4 py-3 font-mono text-xs text-[#0756D8]">{o.referenceCode}</td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-[#102A72]">{o.customerName}</p>
                            <p className="text-xs text-[#64748B]">{o.customerEmail}</p>
                          </td>
                          <td className="px-4 py-3 text-[#475569]">{o.serviceName}</td>
                          <td className="px-4 py-3">
                            <select
                              value={o.status}
                              onChange={(e) => {
                                void adminUpdateOrderStatus(o.id, e.target.value as OrderRecord['status'])
                                  .then(() => {
                                    showToast('ok', `Updated ${o.referenceCode}.`);
                                    return loadAll();
                                  })
                                  .catch((err) => showToast('err', formatUserFriendlyFirestoreError(err)));
                              }}
                              className="text-xs border border-[#E3E9F3] rounded px-2 py-1"
                            >
                              {['pending_review', 'quoted', 'approved', 'in_progress', 'completed', 'cancelled'].map((s) => (
                                <option key={s} value={s}>{s}</option>
                              ))}
                            </select>
                          </td>
                          <td className="px-4 py-3 text-right space-x-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setQtOwnerId(o.ownerId);
                                setQtOrderId(o.id);
                                setQtTitle(`${o.serviceName} — ${o.referenceCode}`);
                                selectTab('quotes');
                              }}
                              className="text-xs font-semibold text-[#0756D8] hover:underline cursor-pointer"
                            >
                              Quote
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                void adminCreateProject({
                                  ownerId: o.ownerId,
                                  orderId: o.id,
                                  title: `${o.serviceName} Project`,
                                  serviceName: o.serviceName,
                                  summary: o.projectBrief.slice(0, 400),
                                })
                                  .then(() => {
                                    showToast('ok', 'Project created from order.');
                                    return loadAll();
                                  })
                                  .catch((err) => showToast('err', formatUserFriendlyFirestoreError(err)));
                              }}
                              className="text-xs font-semibold text-[#7616B8] hover:underline cursor-pointer"
                            >
                              Start Project
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === 'quotes' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form onSubmit={handleCreateQuote} className="lg:col-span-5 bg-white border border-[#E3E9F3] rounded-xl p-6 space-y-4">
                <h2 className="font-display text-lg font-bold text-[#102A72]">Issue Formal Quote</h2>
                <select value={qtOwnerId} onChange={(e) => setQtOwnerId(e.target.value)} className={inputClass} required>
                  <option value="">Select customer...</option>
                  {users.map((u) => (
                    <option key={u.uid} value={u.uid}>{u.fullName} ({u.email})</option>
                  ))}
                </select>
                <input type="text" placeholder="Quote title *" value={qtTitle} onChange={(e) => setQtTitle(e.target.value)} className={inputClass} required />
                <input type="number" step="0.01" min="0" placeholder="Amount (USD) *" value={qtAmount} onChange={(e) => setQtAmount(e.target.value)} className={inputClass} required />
                <textarea rows={4} placeholder="Scope & deliverables summary *" value={qtScope} onChange={(e) => setQtScope(e.target.value)} className={inputClass} required />
                <button type="submit" disabled={busy} className="px-5 py-2.5 text-sm font-semibold rounded-md bg-[#0756D8] text-white hover:bg-[#102A72] cursor-pointer">
                  Send Quote
                </button>
                <hr className="border-[#E3E9F3]" />
                <h3 className="font-display text-base font-bold text-[#102A72]">Issue Invoice</h3>
                <select value={invOwnerId} onChange={(e) => setInvOwnerId(e.target.value)} className={inputClass}>
                  <option value="">Select customer...</option>
                  {users.map((u) => (
                    <option key={u.uid} value={u.uid}>{u.fullName} ({u.email})</option>
                  ))}
                </select>
                <input type="text" placeholder="Invoice description" value={invDesc} onChange={(e) => setInvDesc(e.target.value)} className={inputClass} />
                <input type="number" step="0.01" min="0" placeholder="Amount (USD)" value={invAmount} onChange={(e) => setInvAmount(e.target.value)} className={inputClass} />
                <button type="button" onClick={(e) => void handleCreateInvoice(e)} disabled={busy} className="px-5 py-2 text-xs font-semibold rounded-md border border-[#E3E9F3] text-[#102A72] hover:border-[#0756D8] cursor-pointer">
                  Issue Invoice
                </button>
              </form>
              <div className="lg:col-span-7 bg-white border border-[#E3E9F3] rounded-xl p-6 space-y-3">
                <h2 className="font-display text-lg font-bold text-[#102A72]">Issued Quotes</h2>
                {quotes.length === 0 ? (
                  <p className="text-sm text-[#64748B]">No quotes issued yet.</p>
                ) : (
                  <ul className="divide-y divide-[#E3E9F3] text-sm">
                    {quotes.map((q) => (
                      <li key={q.id} className="py-3 flex items-center justify-between gap-4">
                        <div>
                          <p className="font-semibold text-[#102A72]">{q.title}</p>
                          <p className="text-xs font-mono text-[#64748B]">{q.referenceCode} · {q.currency} {Number(q.amountUsd).toFixed(2)}</p>
                        </div>
                        <StatusText status={q.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {activeTab === 'projects' && (
            <div className="bg-white border border-[#E3E9F3] rounded-xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#102A72]">Active Projects</h2>
              {projects.length === 0 ? (
                <p className="text-sm text-[#64748B]">Start a project from any order in the Orders tab.</p>
              ) : (
                <div className="space-y-4">
                  {projects.map((p) => (
                    <div key={p.id} className="border border-[#E3E9F3] rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="font-semibold text-[#102A72]">{p.title}</p>
                        <p className="text-xs text-[#64748B]">{p.serviceName}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          defaultValue={p.progressPercent}
                          onBlur={(e) => {
                            void adminUpdateProject(p.id, {
                              status: p.status,
                              progressPercent: Number(e.target.value),
                            }).then(loadAll);
                          }}
                          className="w-20 text-xs border border-[#E3E9F3] rounded px-2 py-1 tabular-nums"
                        />
                        <select
                          value={p.status}
                          onChange={(e) => {
                            void adminUpdateProject(p.id, {
                              status: e.target.value as ProjectRecord['status'],
                              progressPercent: p.progressPercent,
                            }).then(loadAll);
                          }}
                          className="text-xs border border-[#E3E9F3] rounded px-2 py-1"
                        >
                          {['planning', 'active', 'review', 'completed', 'on_hold'].map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'services' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {isAdmin && (
                <form onSubmit={handleCreateService} className="lg:col-span-5 bg-white border border-[#E3E9F3] rounded-xl p-6 space-y-4">
                  <h2 className="font-display text-lg font-bold text-[#102A72]">Add Service</h2>
                  <input type="text" placeholder="Service name *" value={svcName} onChange={(e) => setSvcName(e.target.value)} className={inputClass} required />
                  <input type="text" placeholder="Category name *" value={svcCategory} onChange={(e) => setSvcCategory(e.target.value)} className={inputClass} required />
                  <input type="text" placeholder="Short summary (10+ chars) *" value={svcSummary} onChange={(e) => setSvcSummary(e.target.value)} className={inputClass} required />
                  <textarea rows={4} placeholder="Full description (20+ chars) *" value={svcDesc} onChange={(e) => setSvcDesc(e.target.value)} className={inputClass} required />
                  <div className="grid grid-cols-2 gap-3">
                    <input type="text" placeholder="Pricing model" value={svcPriceModel} onChange={(e) => setSvcPriceModel(e.target.value)} className={inputClass} />
                    <input type="text" placeholder="Starting estimate" value={svcStarting} onChange={(e) => setSvcStarting(e.target.value)} className={inputClass} />
                  </div>
                  <input type="text" placeholder="Estimated duration" value={svcDuration} onChange={(e) => setSvcDuration(e.target.value)} className={inputClass} />
                  <button type="submit" disabled={busy} className="px-5 py-2.5 text-sm font-semibold rounded-md bg-[#0756D8] text-white hover:bg-[#102A72] cursor-pointer">
                    Publish Service
                  </button>
                </form>
              )}
              <div className={`${isAdmin ? 'lg:col-span-7' : 'lg:col-span-12'} bg-white border border-[#E3E9F3] rounded-xl p-6 space-y-3`}>
                <h2 className="font-display text-lg font-bold text-[#102A72]">
                  Firestore Service Catalog ({services.length})
                </h2>
                {services.length === 0 ? (
                  <p className="text-sm text-[#64748B]">
                    No services saved in Firestore yet. Click &ldquo;Sync Core Catalog&rdquo; in Overview or add a service.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#E3E9F3] text-sm">
                    {services.map((s) => (
                      <li key={s.id} className="py-3 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <p className="font-semibold text-[#102A72] truncate">{s.name}</p>
                          <p className="text-xs text-[#64748B]">{s.categoryName} · {s.pricingModel}</p>
                        </div>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => {
                              void deleteServiceAdmin(s.id).then(loadAll);
                            }}
                            className="text-red-700 hover:text-red-900 cursor-pointer p-1"
                            aria-label={`Delete ${s.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {activeTab === 'users' && (
            <div className="bg-white border border-[#E3E9F3] rounded-xl overflow-hidden">
              <div className="p-5 border-b border-[#E3E9F3]">
                <h2 className="font-display text-lg font-bold text-[#102A72]">Registered Users</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#F8FAFF] text-xs text-[#64748B] border-b border-[#E3E9F3]">
                    <tr>
                      <th className="px-4 py-3">User</th>
                      <th className="px-4 py-3">Country</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Joined</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3E9F3]">
                    {users.map((u) => (
                      <tr key={u.uid}>
                        <td className="px-4 py-3">
                          <p className="font-medium text-[#102A72]">{u.fullName}</p>
                          <p className="text-xs text-[#64748B]">{u.email}</p>
                        </td>
                        <td className="px-4 py-3 text-[#64748B]">{u.country || '—'}</td>
                        <td className="px-4 py-3">
                          {isAdmin ? (
                            <select
                              value={u.role}
                              onChange={(e) => {
                                void adminUpdateUserRole(u.uid, e.target.value as AppRole, u.isActive)
                                  .then(() => {
                                    showToast('ok', `Role updated for ${u.email}.`);
                                    return loadAll();
                                  })
                                  .catch((err) => showToast('err', formatUserFriendlyFirestoreError(err)));
                              }}
                              className="text-xs border border-[#E3E9F3] rounded px-2 py-1"
                            >
                              <option value="customer">customer</option>
                              <option value="provider">provider</option>
                              <option value="staff">staff</option>
                              <option value="admin">admin</option>
                            </select>
                          ) : (
                            <span className="text-xs">{u.role}</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-[#64748B]">{formatFirestoreDate(u.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'providers' && (
            <div className="bg-white border border-[#E3E9F3] rounded-xl p-6 space-y-3">
              <h2 className="font-display text-lg font-bold text-[#102A72]">Providers Directory</h2>
              {providers.length === 0 ? (
                <p className="text-sm text-[#64748B]">No provider records added yet.</p>
              ) : (
                <ul className="divide-y divide-[#E3E9F3] text-sm">
                  {providers.map((p) => (
                    <li key={p.id} className="py-3 flex justify-between">
                      <div>
                        <p className="font-semibold text-[#102A72]">{p.displayName}</p>
                        <p className="text-xs text-[#64748B]">{p.specialty} · {p.country}</p>
                      </div>
                      <StatusText status={p.verificationStatus} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activeTab === 'reviews' && (
            <div className="bg-white border border-[#E3E9F3] rounded-xl p-6 space-y-3">
              <h2 className="font-display text-lg font-bold text-[#102A72]">Customer Reviews Moderation</h2>
              {reviews.length === 0 ? (
                <p className="text-sm text-[#64748B]">No reviews submitted yet.</p>
              ) : (
                <ul className="divide-y divide-[#E3E9F3] text-sm">
                  {reviews.map((r) => (
                    <li key={r.id} className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <p className="font-semibold text-[#102A72]">{r.authorName} · {r.rating}/5</p>
                        <p className="text-xs text-[#64748B]">{r.comment}</p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => void adminModerateReview(r.id, 'published').then(loadAll)}
                          className="text-xs font-semibold text-emerald-700 cursor-pointer"
                        >
                          Publish
                        </button>
                        <button
                          type="button"
                          onClick={() => void adminModerateReview(r.id, 'hidden').then(loadAll)}
                          className="text-xs font-semibold text-[#64748B] cursor-pointer"
                        >
                          Hide
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activeTab === 'support' && (
            <div className="bg-white border border-[#E3E9F3] rounded-xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#102A72]">Support Tickets</h2>
              {tickets.length === 0 ? (
                <p className="text-sm text-[#64748B]">No support tickets open.</p>
              ) : (
                <div className="space-y-4">
                  {tickets.map((t) => (
                    <div key={t.id} className="border border-[#E3E9F3] rounded-lg p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-[#102A72]">{t.subject}</p>
                        <StatusText status={t.status} />
                      </div>
                      <p className="text-sm text-[#475569]">{t.description}</p>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          placeholder="Write reply..."
                          value={ticketReplies[t.id] ?? t.adminReply}
                          onChange={(e) => setTicketReplies((prev) => ({ ...prev, [t.id]: e.target.value }))}
                          className={inputClass}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            void adminReplySupportTicket(t.id, 'resolved', ticketReplies[t.id] ?? t.adminReply)
                              .then(() => {
                                showToast('ok', 'Ticket updated.');
                                return loadAll();
                              })
                              .catch((err) => showToast('err', formatUserFriendlyFirestoreError(err)));
                          }}
                          className="px-4 py-2 text-xs font-semibold rounded-md bg-[#0756D8] text-white cursor-pointer whitespace-nowrap"
                        >
                          Reply &amp; Resolve
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'content' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form onSubmit={handleSaveContent} className="lg:col-span-5 bg-white border border-[#E3E9F3] rounded-xl p-6 space-y-4">
                <h2 className="font-display text-lg font-bold text-[#102A72]">Edit Site Content</h2>
                <input type="text" placeholder="Content key (e.g. homepage_notice)" value={contentKey} onChange={(e) => setContentKey(e.target.value)} className={inputClass} required />
                <input type="text" placeholder="Heading / Title *" value={contentTitle} onChange={(e) => setContentTitle(e.target.value)} className={inputClass} required />
                <textarea rows={4} placeholder="Content body" value={contentBody} onChange={(e) => setContentBody(e.target.value)} className={inputClass} />
                <button type="submit" disabled={busy || !isAdmin} className="px-5 py-2.5 text-sm font-semibold rounded-md bg-[#0756D8] text-white hover:bg-[#102A72] cursor-pointer disabled:opacity-60">
                  Save Content Block
                </button>
              </form>
              <div className="lg:col-span-7 bg-white border border-[#E3E9F3] rounded-xl p-6 space-y-3">
                <h2 className="font-display text-lg font-bold text-[#102A72]">Published Content Blocks</h2>
                {siteContent.length === 0 ? (
                  <p className="text-sm text-[#64748B]">No editable content blocks saved yet.</p>
                ) : (
                  <ul className="divide-y divide-[#E3E9F3] text-sm">
                    {siteContent.map((sc) => (
                      <li key={sc.id} className="py-3 space-y-1">
                        <p className="font-mono text-xs text-[#0756D8]">{sc.key}</p>
                        <p className="font-semibold text-[#102A72]">{sc.title}</p>
                        <p className="text-xs text-[#64748B]">{sc.body}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
