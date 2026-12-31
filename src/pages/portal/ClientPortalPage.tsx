import {
  Bell,
  Briefcase,
  CreditCard,
  FileText,
  FolderOpen,
  HelpCircle,
  Home,
  Lock,
  LogOut,
  MessageSquare,
  Plus,
  Receipt,
  ShieldCheck,
  ShoppingBag,
  User,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { EmailVerificationBanner } from '../../components/AuthGateNotice';
import { StatusText } from '../../components/StatusText';
import { useAuth } from '../../lib/authContext';
import { formatUserFriendlyFirestoreError, resetPasswordByEmail } from '../../lib/firebase';
import {
  addDocumentReference,
  cancelOwnOrder,
  createSupportTicket,
  formatFirestoreDate,
  listMyDocuments,
  listMyInvoices,
  listMyMessages,
  listMyNotifications,
  listMyOrders,
  listMyPayments,
  listMyProjects,
  listMyQuotes,
  listMySupportTickets,
  markNotificationRead,
  respondToQuote,
  sendMessage,
  submitPaymentReference,
  updateOwnUserProfile,
  type DocumentRecord,
  type InvoiceRecord,
  type MessageRecord,
  type NotificationRecord,
  type OrderRecord,
  type PaymentRecord,
  type ProjectRecord,
  type QuoteRecord,
  type SupportTicketRecord,
} from '../../lib/firestoreService';

interface ClientPortalPageProps {
  onNavigateSite: (path: string) => void;
  initialTab?: string;
}

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: Home },
  { id: 'orders', label: 'My Orders', icon: ShoppingBag },
  { id: 'projects', label: 'My Projects', icon: Briefcase },
  { id: 'quotes', label: 'Quotes', icon: FileText },
  { id: 'messages', label: 'Messages', icon: MessageSquare },
  { id: 'documents', label: 'Documents', icon: FolderOpen },
  { id: 'invoices', label: 'Invoices', icon: Receipt },
  { id: 'payments', label: 'Payments', icon: CreditCard },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'support', label: 'Support', icon: HelpCircle },
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'security', label: 'Security', icon: ShieldCheck },
] as const;

export function ClientPortalPage({ onNavigateSite, initialTab = 'overview' }: ClientPortalPageProps) {
  const { user, profile, loading, emailVerified, isAdmin, isStaff, refreshProfile, signOutUser } = useAuth();
  const [activeTab, setActiveTab] = useState(
    NAV_ITEMS.some((n) => n.id === initialTab) ? initialTab : 'overview'
  );
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [quotes, setQuotes] = useState<QuoteRecord[]>([]);
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [tickets, setTickets] = useState<SupportTicketRecord[]>([]);

  // Form states
  const [msgSubject, setMsgSubject] = useState('');
  const [msgBody, setMsgBody] = useState('');
  const [docName, setDocName] = useState('');
  const [docCategory, setDocCategory] = useState('project_asset');
  const [docUrl, setDocUrl] = useState('');
  const [docNotes, setDocNotes] = useState('');
  const [payInvoiceId, setPayInvoiceId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('Bank Transfer');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [tktSubject, setTktSubject] = useState('');
  const [tktCategory, setTktCategory] = useState('general');
  const [tktPriority, setTktPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [tktDesc, setTktDesc] = useState('');
  const [quoteNotes, setQuoteNotes] = useState<Record<string, string>>({});

  // Profile form
  const [profFullName, setProfFullName] = useState('');
  const [profPhone, setProfPhone] = useState('');
  const [profCountry, setProfCountry] = useState('');
  const [profCompany, setProfCompany] = useState('');
  const [profCategory, setProfCategory] = useState('');
  const [profWebsite, setProfWebsite] = useState('');
  const [profDesc, setProfDesc] = useState('');
  const [profPref, setProfPref] = useState<'email' | 'phone' | 'whatsapp'>('email');
  const [profIndividual, setProfIndividual] = useState(true);

  const showToast = useCallback((kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
    setTimeout(() => setToast(null), 5000);
  }, []);

  useEffect(() => {
    if (NAV_ITEMS.some((n) => n.id === initialTab)) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  useEffect(() => {
    if (!loading && !user) {
      onNavigateSite(`/login?next=${encodeURIComponent(`/dashboard/${activeTab}`)}`);
    }
  }, [loading, user, activeTab, onNavigateSite]);

  useEffect(() => {
    if (!profile) return;
    setProfFullName(profile.fullName || '');
    setProfPhone(profile.phone || '');
    setProfCountry(profile.country || '');
    setProfCompany(profile.companyName || '');
    setProfCategory(profile.businessCategory || '');
    setProfWebsite(profile.website || '');
    setProfDesc(profile.businessDescription || '');
    setProfPref(
      profile.contactPreference === 'phone' || profile.contactPreference === 'whatsapp'
        ? profile.contactPreference
        : 'email'
    );
    setProfIndividual(Boolean(profile.isIndividual));
  }, [profile]);

  const loadData = useCallback(async () => {
    if (!user) return;
    const uid = user.uid;
    try {
      const [ord, prj, qt, msg, docs, inv, pay, ntf, tkt] = await Promise.all([
        listMyOrders(uid).catch(() => []),
        listMyProjects(uid).catch(() => []),
        listMyQuotes(uid).catch(() => []),
        listMyMessages(uid).catch(() => []),
        listMyDocuments(uid).catch(() => []),
        listMyInvoices(uid).catch(() => []),
        listMyPayments(uid).catch(() => []),
        listMyNotifications(uid).catch(() => []),
        listMySupportTickets(uid).catch(() => []),
      ]);
      setOrders(ord);
      setProjects(prj);
      setQuotes(qt);
      setMessages(msg);
      setDocuments(docs);
      setInvoices(inv);
      setPayments(pay);
      setNotifications(ntf);
      setTickets(tkt);
    } catch (err) {
      showToast('err', formatUserFriendlyFirestoreError(err));
    }
  }, [user, showToast]);

  useEffect(() => {
    if (user) void loadData();
  }, [user, loadData]);

  function selectTab(id: string) {
    setActiveTab(id);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', id === 'overview' ? '/dashboard' : `/dashboard/${id}`);
    }
  }

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-[#F8FAFF] flex items-center justify-center p-8 text-sm text-[#64748B]">
        <div className="text-center space-y-2">
          <Lock className="w-5 h-5 text-[#0756D8] mx-auto" aria-hidden="true" />
          <p>{loading ? 'Loading your workspace...' : 'Redirecting to login...'}</p>
        </div>
      </div>
    );
  }

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const openInvoices = invoices.filter((i) => i.status === 'unpaid' || i.status === 'partial');
  const openBalance = openInvoices.reduce((acc, i) => acc + (Number(i.amountUsd) || 0), 0);
  const inputClass =
    'w-full rounded-md border border-[#E3E9F3] bg-white px-3.5 py-2.5 text-sm text-[#172033] placeholder:text-[#64748B] focus:border-[#0756D8] focus:outline-none focus:ring-2 focus:ring-[#0756D8]/15';

  async function handleSendMessage(e: FormEvent) {
    e.preventDefault();
    if (!user || !msgBody.trim()) return;
    setBusy(true);
    try {
      await sendMessage({
        ownerId: user.uid,
        senderId: user.uid,
        senderName: profile?.fullName || user.displayName || 'Customer',
        senderRole: 'customer',
        subject: msgSubject.trim() || 'Customer Message',
        body: msgBody.trim(),
      });
      setMsgSubject('');
      setMsgBody('');
      showToast('ok', 'Message sent securely.');
      await loadData();
    } catch (err) {
      showToast('err', formatUserFriendlyFirestoreError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleAddDoc(e: FormEvent) {
    e.preventDefault();
    if (!user || !docName.trim() || !docUrl.trim()) return;
    setBusy(true);
    try {
      await addDocumentReference({
        ownerId: user.uid,
        fileName: docName.trim(),
        category: docCategory,
        fileUrl: docUrl.trim(),
        notes: docNotes.trim(),
      });
      setDocName('');
      setDocUrl('');
      setDocNotes('');
      showToast('ok', 'Document reference saved privately to your account.');
      await loadData();
    } catch (err) {
      showToast('err', formatUserFriendlyFirestoreError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmitPayment(e: FormEvent) {
    e.preventDefault();
    if (!user || !payAmount || !payRef.trim()) return;
    setBusy(true);
    try {
      await submitPaymentReference({
        ownerId: user.uid,
        invoiceId: payInvoiceId,
        amountUsd: Number(payAmount),
        method: payMethod,
        reference: payRef.trim(),
        notes: payNotes.trim(),
      });
      setPayAmount('');
      setPayRef('');
      setPayNotes('');
      showToast('ok', 'Payment reference submitted for admin verification.');
      await loadData();
    } catch (err) {
      showToast('err', formatUserFriendlyFirestoreError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateTicket(e: FormEvent) {
    e.preventDefault();
    if (!user || tktSubject.trim().length < 3 || tktDesc.trim().length < 10) {
      showToast('err', 'Please provide a subject and at least 10 characters describing your issue.');
      return;
    }
    setBusy(true);
    try {
      await createSupportTicket({
        ownerId: user.uid,
        subject: tktSubject.trim(),
        category: tktCategory,
        priority: tktPriority,
        description: tktDesc.trim(),
      });
      setTktSubject('');
      setTktDesc('');
      showToast('ok', 'Support ticket opened.');
      await loadData();
    } catch (err) {
      showToast('err', formatUserFriendlyFirestoreError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    try {
      await updateOwnUserProfile(user.uid, {
        fullName: profFullName,
        phone: profPhone,
        country: profCountry,
        companyName: profCompany,
        businessCategory: profCategory,
        website: profWebsite,
        businessDescription: profDesc,
        contactPreference: profPref,
        isIndividual: profIndividual,
      });
      await refreshProfile();
      showToast('ok', 'Profile saved.');
    } catch (err) {
      showToast('err', formatUserFriendlyFirestoreError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex bg-[#F8FAFF] text-[#172033]">
      {/* Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-white border-r border-[#E3E9F3]">
        <div aria-hidden="true" className="h-[3px] bh-brand-bar" />
        <div className="p-5 border-b border-[#E3E9F3]">
          <button
            type="button"
            onClick={() => onNavigateSite('/')}
            className="font-display text-lg font-bold text-[#102A72] cursor-pointer"
          >
            BusinessHub <span className="text-[#0756D8]">Global</span>
          </button>
          <p className="text-xs text-[#64748B] mt-1 truncate">{profile?.email || user.email}</p>
        </div>

        <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#EEF4FF] text-[#0756D8]'
                    : 'text-[#475569] hover:bg-[#F8FAFF] hover:text-[#102A72]'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {item.label}
                </span>
                {item.id === 'notifications' && unreadCount > 0 && (
                  <span className="text-xs font-mono text-[#E60073] font-semibold tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#E3E9F3] space-y-1">
          {(isAdmin || isStaff) && (
            <button
              type="button"
              onClick={() => onNavigateSite('/admin')}
              className="w-full py-2 px-3 text-xs font-semibold rounded-md bg-[#102A72] text-white hover:bg-[#0756D8] cursor-pointer"
            >
              Switch to Admin Console
            </button>
          )}
          <button
            type="button"
            onClick={() => void signOutUser().then(() => onNavigateSite('/'))}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 text-xs font-medium text-[#64748B] hover:text-[#102A72] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Log out
          </button>
        </div>
      </aside>

      {/* Main workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-[#E3E9F3] px-5 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#64748B]">Customer Dashboard</p>
            <h1 className="font-display text-xl font-bold text-[#102A72]">
              {NAV_ITEMS.find((n) => n.id === activeTab)?.label || 'Overview'}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigateSite('/order')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-md bg-[#0756D8] text-white hover:bg-[#102A72] cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              New Order
            </button>
            <button
              type="button"
              onClick={() => onNavigateSite('/')}
              className="px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md border border-[#E3E9F3] text-[#102A72] hover:border-[#0756D8] cursor-pointer whitespace-nowrap"
            >
              Browse Site
            </button>
          </div>
        </header>

        {/* Mobile tab strip */}
        <div className="lg:hidden bg-white border-b border-[#E3E9F3] px-4 py-2 overflow-x-auto flex gap-1.5">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => selectTab(item.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === item.id ? 'bg-[#0756D8] text-white' : 'text-[#475569] bg-[#F8FAFF]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <main className="p-5 sm:p-8 max-w-6xl w-full space-y-6">
          <EmailVerificationBanner />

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
                  { label: 'Orders', value: orders.length },
                  { label: 'Active Projects', value: projects.filter((p) => p.status !== 'completed').length },
                  { label: 'Quotes', value: quotes.length },
                  { label: 'Open Balance', value: `$${openBalance.toFixed(2)}` },
                ].map((stat) => (
                  <div key={stat.label} className="bg-white border border-[#E3E9F3] rounded-xl p-5">
                    <p className="text-xs text-[#64748B]">{stat.label}</p>
                    <p className="font-display text-2xl font-bold text-[#102A72] tabular-nums mt-1">
                      {stat.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-[#E3E9F3] rounded-xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-lg font-bold text-[#102A72]">Recent Orders</h2>
                    <button
                      type="button"
                      onClick={() => selectTab('orders')}
                      className="text-xs font-semibold text-[#0756D8] hover:underline cursor-pointer"
                    >
                      View all
                    </button>
                  </div>
                  {orders.length === 0 ? (
                    <div className="text-sm text-[#64748B] py-4 space-y-3">
                      <p>You have not placed any orders yet.</p>
                      <button
                        type="button"
                        onClick={() => onNavigateSite('/services')}
                        className="text-xs font-semibold text-[#0756D8] hover:underline cursor-pointer"
                      >
                        Browse services catalog →
                      </button>
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#E3E9F3] text-sm">
                      {orders.slice(0, 5).map((o) => (
                        <li key={o.id} className="py-3 flex items-center justify-between gap-4">
                          <div className="min-w-0">
                            <p className="font-semibold text-[#102A72] truncate">{o.serviceName}</p>
                            <p className="text-xs text-[#64748B] font-mono">{o.referenceCode}</p>
                          </div>
                          <StatusText status={o.status} />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="bg-white border border-[#E3E9F3] rounded-xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-lg font-bold text-[#102A72]">Notifications</h2>
                    <button
                      type="button"
                      onClick={() => selectTab('notifications')}
                      className="text-xs font-semibold text-[#0756D8] hover:underline cursor-pointer"
                    >
                      View all
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-sm text-[#64748B] py-4">No notifications yet.</p>
                  ) : (
                    <ul className="divide-y divide-[#E3E9F3] text-sm">
                      {notifications.slice(0, 5).map((n) => (
                        <li key={n.id} className="py-3 space-y-0.5">
                          <p className={`font-medium ${n.isRead ? 'text-[#64748B]' : 'text-[#102A72]'}`}>
                            {n.title}
                          </p>
                          <p className="text-xs text-[#64748B]">{n.body}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'orders' && (
            <div className="bg-white border border-[#E3E9F3] rounded-xl overflow-hidden">
              <div className="p-5 border-b border-[#E3E9F3] flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-[#102A72]">My Orders</h2>
                <button
                  type="button"
                  onClick={() => onNavigateSite('/order')}
                  className="text-xs font-semibold text-[#0756D8] hover:underline cursor-pointer"
                >
                  + Place new order
                </button>
              </div>
              {orders.length === 0 ? (
                <p className="p-8 text-sm text-[#64748B]">No orders submitted yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[#F8FAFF] text-xs text-[#64748B] border-b border-[#E3E9F3]">
                      <tr>
                        <th className="px-5 py-3">Reference</th>
                        <th className="px-5 py-3">Service</th>
                        <th className="px-5 py-3">Package</th>
                        <th className="px-5 py-3">Date</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E3E9F3]">
                      {orders.map((o) => (
                        <tr key={o.id}>
                          <td className="px-5 py-3.5 font-mono text-xs text-[#0756D8]">{o.referenceCode}</td>
                          <td className="px-5 py-3.5 font-medium text-[#102A72]">{o.serviceName}</td>
                          <td className="px-5 py-3.5 text-[#64748B]">{o.packageName || 'Custom'}</td>
                          <td className="px-5 py-3.5 text-[#64748B] tabular-nums">{formatFirestoreDate(o.createdAt)}</td>
                          <td className="px-5 py-3.5"><StatusText status={o.status} /></td>
                          <td className="px-5 py-3.5 text-right">
                            {(o.status === 'pending_review' || o.status === 'quoted') && (
                              <button
                                type="button"
                                onClick={() => {
                                  void cancelOwnOrder(o.id)
                                    .then(() => {
                                      showToast('ok', `Order ${o.referenceCode} cancelled.`);
                                      return loadData();
                                    })
                                    .catch((err) => showToast('err', formatUserFriendlyFirestoreError(err)));
                                }}
                                className="text-xs font-medium text-red-700 hover:underline cursor-pointer"
                              >
                                Cancel
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === 'projects' && (
            <div className="bg-white border border-[#E3E9F3] rounded-xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#102A72]">My Projects</h2>
              {projects.length === 0 ? (
                <p className="text-sm text-[#64748B]">
                  Active projects appear here once an order quote is approved and delivery starts.
                </p>
              ) : (
                <div className="space-y-4">
                  {projects.map((p) => (
                    <div key={p.id} className="border border-[#E3E9F3] rounded-lg p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-[#102A72]">{p.title}</p>
                          <p className="text-xs text-[#64748B]">{p.serviceName}</p>
                        </div>
                        <StatusText status={p.status} />
                      </div>
                      <p className="text-sm text-[#475569]">{p.summary}</p>
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs text-[#64748B] tabular-nums">
                          <span>Progress</span>
                          <span>{p.progressPercent}%</span>
                        </div>
                        <div className="h-2 rounded-full bg-[#EEF4FF] overflow-hidden">
                          <div className="h-full bh-brand-bar" style={{ width: `${p.progressPercent}%` }} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'quotes' && (
            <div className="bg-white border border-[#E3E9F3] rounded-xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#102A72]">Quotes</h2>
              {quotes.length === 0 ? (
                <p className="text-sm text-[#64748B]">Formal quotations issued for your requests will appear here.</p>
              ) : (
                <div className="space-y-4">
                  {quotes.map((q) => (
                    <div key={q.id} className="border border-[#E3E9F3] rounded-lg p-5 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="font-mono text-xs text-[#0756D8]">{q.referenceCode}</p>
                          <h3 className="font-semibold text-[#102A72]">{q.title}</h3>
                        </div>
                        <div className="text-right">
                          <p className="font-display text-lg font-bold text-[#102A72] tabular-nums">
                            {q.currency} {Number(q.amountUsd).toFixed(2)}
                          </p>
                          <StatusText status={q.status} />
                        </div>
                      </div>
                      <p className="text-sm text-[#475569]">{q.scopeSummary}</p>
                      {q.status === 'sent' && (
                        <div className="pt-2 space-y-2 border-t border-[#E3E9F3]">
                          <input
                            type="text"
                            placeholder="Optional note before approving or rejecting..."
                            value={quoteNotes[q.id] || ''}
                            onChange={(e) => setQuoteNotes((prev) => ({ ...prev, [q.id]: e.target.value }))}
                            className={inputClass}
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                void respondToQuote(q.id, 'approved', quoteNotes[q.id] || '')
                                  .then(() => {
                                    showToast('ok', 'Quote approved.');
                                    return loadData();
                                  })
                                  .catch((err) => showToast('err', formatUserFriendlyFirestoreError(err)));
                              }}
                              className="px-4 py-2 text-xs font-semibold rounded-md bg-[#0756D8] text-white hover:bg-[#102A72] cursor-pointer"
                            >
                              Approve Quote
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                void respondToQuote(q.id, 'rejected', quoteNotes[q.id] || '')
                                  .then(() => {
                                    showToast('ok', 'Quote declined.');
                                    return loadData();
                                  })
                                  .catch((err) => showToast('err', formatUserFriendlyFirestoreError(err)));
                              }}
                              className="px-4 py-2 text-xs font-semibold rounded-md border border-[#E3E9F3] text-[#475569] cursor-pointer"
                            >
                              Decline
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'messages' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form onSubmit={handleSendMessage} className="lg:col-span-5 bg-white border border-[#E3E9F3] rounded-xl p-6 space-y-4">
                <h2 className="font-display text-lg font-bold text-[#102A72]">New Message</h2>
                <input
                  type="text"
                  placeholder="Subject"
                  value={msgSubject}
                  onChange={(e) => setMsgSubject(e.target.value)}
                  className={inputClass}
                />
                <textarea
                  rows={4}
                  placeholder="Write your message to our team..."
                  value={msgBody}
                  onChange={(e) => setMsgBody(e.target.value)}
                  className={inputClass}
                  required
                />
                <button
                  type="submit"
                  disabled={busy || !emailVerified}
                  className="px-5 py-2.5 text-sm font-semibold rounded-md bg-[#0756D8] text-white hover:bg-[#102A72] cursor-pointer disabled:opacity-60"
                >
                  Send Message
                </button>
              </form>
              <div className="lg:col-span-7 bg-white border border-[#E3E9F3] rounded-xl p-6 space-y-3">
                <h2 className="font-display text-lg font-bold text-[#102A72]">Message Thread</h2>
                {messages.length === 0 ? (
                  <p className="text-sm text-[#64748B]">No messages yet.</p>
                ) : (
                  <ul className="space-y-3">
                    {messages.map((m) => (
                      <li key={m.id} className="border border-[#E3E9F3] rounded-lg p-4 space-y-1">
                        <div className="flex justify-between text-xs text-[#64748B]">
                          <span className="font-semibold text-[#102A72]">{m.senderName} · {m.senderRole}</span>
                          <span>{formatFirestoreDate(m.createdAt)}</span>
                        </div>
                        {m.subject && <p className="text-sm font-semibold text-[#172033]">{m.subject}</p>}
                        <p className="text-sm text-[#475569]">{m.body}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {activeTab === 'documents' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form onSubmit={handleAddDoc} className="lg:col-span-5 bg-white border border-[#E3E9F3] rounded-xl p-6 space-y-4">
                <h2 className="font-display text-lg font-bold text-[#102A72]">Register Document Link</h2>
                <p className="text-xs text-[#64748B]">
                  On the Spark plan, store secure HTTPS links (e.g., Google Drive or Dropbox restricted share links) rather than raw blobs.
                </p>
                <input type="text" placeholder="Document name *" value={docName} onChange={(e) => setDocName(e.target.value)} className={inputClass} required />
                <select value={docCategory} onChange={(e) => setDocCategory(e.target.value)} className={inputClass}>
                  <option value="project_asset">Project Brief / Asset</option>
                  <option value="brand_file">Brand File</option>
                  <option value="registration_doc">Registration / Admin Doc</option>
                  <option value="other">Other</option>
                </select>
                <input type="url" placeholder="https://..." value={docUrl} onChange={(e) => setDocUrl(e.target.value)} className={inputClass} required />
                <textarea rows={2} placeholder="Notes (optional)" value={docNotes} onChange={(e) => setDocNotes(e.target.value)} className={inputClass} />
                <button
                  type="submit"
                  disabled={busy || !emailVerified}
                  className="px-5 py-2.5 text-sm font-semibold rounded-md bg-[#0756D8] text-white hover:bg-[#102A72] cursor-pointer disabled:opacity-60"
                >
                  Save Reference
                </button>
              </form>
              <div className="lg:col-span-7 bg-white border border-[#E3E9F3] rounded-xl p-6 space-y-3">
                <h2 className="font-display text-lg font-bold text-[#102A72]">My Documents</h2>
                {documents.length === 0 ? (
                  <p className="text-sm text-[#64748B]">No documents saved yet.</p>
                ) : (
                  <ul className="divide-y divide-[#E3E9F3] text-sm">
                    {documents.map((d) => (
                      <li key={d.id} className="py-3 flex items-center justify-between gap-4">
                        <div>
                          <p className="font-medium text-[#102A72]">{d.fileName}</p>
                          <p className="text-xs text-[#64748B]">{d.category} · {formatFirestoreDate(d.createdAt)}</p>
                        </div>
                        <a
                          href={d.fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-semibold text-[#0756D8] hover:underline"
                        >
                          Open
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {activeTab === 'invoices' && (
            <div className="bg-white border border-[#E3E9F3] rounded-xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#102A72]">Invoices</h2>
              {invoices.length === 0 ? (
                <p className="text-sm text-[#64748B]">No invoices issued yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[#F8FAFF] text-xs text-[#64748B] border-b border-[#E3E9F3]">
                      <tr>
                        <th className="px-4 py-3">Invoice</th>
                        <th className="px-4 py-3">Description</th>
                        <th className="px-4 py-3 text-right">Amount</th>
                        <th className="px-4 py-3">Due</th>
                        <th className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E3E9F3]">
                      {invoices.map((i) => (
                        <tr key={i.id}>
                          <td className="px-4 py-3 font-mono text-xs text-[#0756D8]">{i.invoiceNumber}</td>
                          <td className="px-4 py-3 text-[#172033]">{i.description}</td>
                          <td className="px-4 py-3 text-right tabular-nums font-semibold">
                            {i.currency} {Number(i.amountUsd).toFixed(2)}
                          </td>
                          <td className="px-4 py-3 text-[#64748B]">{i.dueDate || '—'}</td>
                          <td className="px-4 py-3"><StatusText status={i.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === 'payments' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form onSubmit={handleSubmitPayment} className="lg:col-span-5 bg-white border border-[#E3E9F3] rounded-xl p-6 space-y-4">
                <h2 className="font-display text-lg font-bold text-[#102A72]">Submit Payment Reference</h2>
                <p className="text-xs text-[#64748B]">
                  All submitted payments stay pending until verified manually by an administrator.
                </p>
                <select value={payInvoiceId} onChange={(e) => setPayInvoiceId(e.target.value)} className={inputClass}>
                  <option value="">General / Unlinked Payment</option>
                  {invoices.map((i) => (
                    <option key={i.id} value={i.id}>{i.invoiceNumber} ({i.currency} {i.amountUsd})</option>
                  ))}
                </select>
                <input type="number" step="0.01" min="0.01" placeholder="Amount (USD) *" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className={inputClass} required />
                <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className={inputClass}>
                  <option>Bank Transfer</option>
                  <option>M-Pesa</option>
                  <option>Wire / SWIFT</option>
                  <option>Card Gateway</option>
                </select>
                <input type="text" placeholder="Transaction reference *" value={payRef} onChange={(e) => setPayRef(e.target.value)} className={inputClass} required />
                <textarea rows={2} placeholder="Notes (optional)" value={payNotes} onChange={(e) => setPayNotes(e.target.value)} className={inputClass} />
                <button
                  type="submit"
                  disabled={busy || !emailVerified}
                  className="px-5 py-2.5 text-sm font-semibold rounded-md bg-[#0756D8] text-white hover:bg-[#102A72] cursor-pointer disabled:opacity-60"
                >
                  Submit for Verification
                </button>
              </form>
              <div className="lg:col-span-7 bg-white border border-[#E3E9F3] rounded-xl p-6 space-y-3">
                <h2 className="font-display text-lg font-bold text-[#102A72]">Payment History</h2>
                {payments.length === 0 ? (
                  <p className="text-sm text-[#64748B]">No payment references submitted yet.</p>
                ) : (
                  <ul className="divide-y divide-[#E3E9F3] text-sm">
                    {payments.map((p) => (
                      <li key={p.id} className="py-3 flex items-center justify-between gap-4">
                        <div>
                          <p className="font-semibold text-[#102A72] tabular-nums">
                            {p.currency} {Number(p.amountUsd).toFixed(2)} · {p.method}
                          </p>
                          <p className="text-xs font-mono text-[#64748B]">{p.reference}</p>
                        </div>
                        <StatusText status={p.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {activeTab === 'notifications' && (
            <div className="bg-white border border-[#E3E9F3] rounded-xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#102A72]">Notifications</h2>
              {notifications.length === 0 ? (
                <p className="text-sm text-[#64748B]">No notifications yet.</p>
              ) : (
                <ul className="divide-y divide-[#E3E9F3]">
                  {notifications.map((n) => (
                    <li key={n.id} className="py-3.5 flex items-start justify-between gap-4">
                      <div>
                        <p className={`text-sm font-semibold ${n.isRead ? 'text-[#64748B]' : 'text-[#102A72]'}`}>
                          {n.title}
                        </p>
                        <p className="text-xs text-[#64748B] mt-0.5">{n.body}</p>
                      </div>
                      {!n.isRead && (
                        <button
                          type="button"
                          onClick={() => {
                            void markNotificationRead(n.id).then(loadData);
                          }}
                          className="text-xs font-semibold text-[#0756D8] hover:underline cursor-pointer whitespace-nowrap"
                        >
                          Mark read
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activeTab === 'support' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form onSubmit={handleCreateTicket} className="lg:col-span-5 bg-white border border-[#E3E9F3] rounded-xl p-6 space-y-4">
                <h2 className="font-display text-lg font-bold text-[#102A72]">Open Support Ticket</h2>
                <input type="text" placeholder="Subject *" value={tktSubject} onChange={(e) => setTktSubject(e.target.value)} className={inputClass} required />
                <div className="grid grid-cols-2 gap-3">
                  <select value={tktCategory} onChange={(e) => setTktCategory(e.target.value)} className={inputClass}>
                    <option value="general">General</option>
                    <option value="billing">Billing</option>
                    <option value="technical">Technical</option>
                    <option value="project">Project Delivery</option>
                  </select>
                  <select value={tktPriority} onChange={(e) => setTktPriority(e.target.value as typeof tktPriority)} className={inputClass}>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
                <textarea rows={4} placeholder="Describe how we can help... *" value={tktDesc} onChange={(e) => setTktDesc(e.target.value)} className={inputClass} required />
                <button
                  type="submit"
                  disabled={busy || !emailVerified}
                  className="px-5 py-2.5 text-sm font-semibold rounded-md bg-[#0756D8] text-white hover:bg-[#102A72] cursor-pointer disabled:opacity-60"
                >
                  Submit Ticket
                </button>
              </form>
              <div className="lg:col-span-7 bg-white border border-[#E3E9F3] rounded-xl p-6 space-y-3">
                <h2 className="font-display text-lg font-bold text-[#102A72]">My Support Tickets</h2>
                {tickets.length === 0 ? (
                  <p className="text-sm text-[#64748B]">No support tickets opened yet.</p>
                ) : (
                  <ul className="space-y-3">
                    {tickets.map((t) => (
                      <li key={t.id} className="border border-[#E3E9F3] rounded-lg p-4 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-semibold text-[#102A72]">{t.subject}</p>
                          <StatusText status={t.status} />
                        </div>
                        <p className="text-sm text-[#475569]">{t.description}</p>
                        {t.adminReply && (
                          <div className="rounded-md bg-[#EEF4FF] p-3 text-xs text-[#102A72]">
                            <strong>Staff reply:</strong> {t.adminReply}
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {activeTab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="bg-white border border-[#E3E9F3] rounded-xl p-6 sm:p-8 max-w-2xl space-y-4">
              <h2 className="font-display text-lg font-bold text-[#102A72]">Account Profile</h2>
              <div className="flex items-center gap-2 text-sm text-[#172033]">
                <input id="prof-ind" type="checkbox" checked={profIndividual} onChange={(e) => setProfIndividual(e.target.checked)} />
                <label htmlFor="prof-ind">Individual account</label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172033] mb-1">Full Name</label>
                  <input type="text" value={profFullName} onChange={(e) => setProfFullName(e.target.value)} className={inputClass} required />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172033] mb-1">Company</label>
                  <input type="text" value={profCompany} onChange={(e) => setProfCompany(e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172033] mb-1">Phone</label>
                  <input type="text" value={profPhone} onChange={(e) => setProfPhone(e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172033] mb-1">Country</label>
                  <input type="text" value={profCountry} onChange={(e) => setProfCountry(e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172033] mb-1">Category</label>
                  <input type="text" value={profCategory} onChange={(e) => setProfCategory(e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172033] mb-1">Contact Preference</label>
                  <select value={profPref} onChange={(e) => setProfPref(e.target.value as typeof profPref)} className={inputClass}>
                    <option value="email">Email</option>
                    <option value="phone">Phone</option>
                    <option value="whatsapp">WhatsApp</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#172033] mb-1">Website</label>
                <input type="text" value={profWebsite} onChange={(e) => setProfWebsite(e.target.value)} placeholder="https://..." className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#172033] mb-1">About / Description</label>
                <textarea rows={3} value={profDesc} onChange={(e) => setProfDesc(e.target.value)} className={inputClass} />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2.5 text-sm font-semibold rounded-md bg-[#0756D8] text-white hover:bg-[#102A72] cursor-pointer disabled:opacity-60"
              >
                Save Profile
              </button>
            </form>
          )}

          {activeTab === 'security' && (
            <div className="bg-white border border-[#E3E9F3] rounded-xl p-6 sm:p-8 max-w-2xl space-y-5">
              <h2 className="font-display text-lg font-bold text-[#102A72]">Account Security</h2>
              <div className="text-sm text-[#475569] space-y-1.5">
                <p><strong>Signed in email:</strong> {user.email}</p>
                <p><strong>Account role:</strong> {profile?.appRole || 'customer'}</p>
                <p><strong>Email verified:</strong> {emailVerified ? 'Yes' : 'Pending verification'}</p>
              </div>
              <div className="flex flex-wrap gap-3 pt-2 border-t border-[#E3E9F3]">
                <button
                  type="button"
                  onClick={() => {
                    if (!user.email) return;
                    void resetPasswordByEmail(user.email)
                      .then(() => showToast('ok', 'Password reset email sent.'))
                      .catch((err) => showToast('err', err instanceof Error ? err.message : 'Could not send reset email.'));
                  }}
                  className="px-4 py-2 text-xs font-semibold rounded-md border border-[#E3E9F3] text-[#102A72] hover:border-[#0756D8] cursor-pointer"
                >
                  Send Password Reset Email
                </button>
                <button
                  type="button"
                  onClick={() => void signOutUser().then(() => onNavigateSite('/'))}
                  className="px-4 py-2 text-xs font-semibold rounded-md bg-[#102A72] text-white hover:bg-[#0756D8] cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
