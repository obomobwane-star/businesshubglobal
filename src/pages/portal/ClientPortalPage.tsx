import { Download, Plus, ShieldCheck, Upload } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CLIENT_NAV_ITEMS, PortalLayout } from '../../components/PortalLayout';
import { PortalMessagingPanel } from '../../components/PortalMessagingPanel';
import { StatusText } from '../../components/StatusText';
import { SERVICE_DIVISIONS } from '../../data/servicesData';
import { useAuth } from '../../lib/authContext';
import { authFetch, resendVerificationEmail } from '../../lib/firebase';
import { downloadPrintableDocument } from '../../lib/pdfExport';
import { ClientAiAssistantView } from '../ai/ClientAiAssistantView';

interface ClientPortalPageProps {
  onNavigateSite: (path: string) => void;
  initialTab?: string;
}

interface SummaryData {
  stats: {
    activeProjects: number;
    completedProjects: number;
    pendingQuotations: number;
    activeContracts: number;
    outstandingBalance: string;
    openInvoicesCount: number;
    unreadNotifications: number;
    pendingRequests: number;
    unreadMessages: number;
  };
  recentRequests: Array<{ id: number; referenceCode: string; divisionName: string; serviceName: string; status: string; createdAt: string }>;
  recentNotifications: Array<{ id: number; title: string; body: string; isRead: boolean; createdAt: string }>;
  upcomingMilestones: Array<{ id: number; title: string; dueDate: string; projectName: string; status: string }>;
}

export function ClientPortalPage({ onNavigateSite, initialTab = 'overview' }: ClientPortalPageProps) {
  const { user, profile, loading, canClaimInitialAdmin, emailVerified, refreshProfile } = useAuth();
  const [activeTab, setActiveTab] = useState(initialTab);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [requests, setRequests] = useState<any[]>([]);
  const [quotations, setQuotations] = useState<any[]>([]);
  const [contracts, setContracts] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [projectDetail, setProjectDetail] = useState<any | null>(null);
  const [revisions, setRevisions] = useState<any[]>([]);
  const [files, setFiles] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [packages, setPackages] = useState<any[]>([]);
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [companies, setCompanies] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<any | null>(null);
  const [ticketMsgs, setTicketMsgs] = useState<any[]>([]);
  const [tktSubject, setTktSubject] = useState('');
  const [tktCategory, setTktCategory] = useState('general');
  const [tktPriority, setTktPriority] = useState('medium');
  const [tktDesc, setTktDesc] = useState('');
  const [tktReply, setTktReply] = useState('');
  const [busy, setBusy] = useState(false);

  // Forms
  const [reqDivision, setReqDivision] = useState(SERVICE_DIVISIONS[0].name);
  const [reqService, setReqService] = useState('');
  const [reqDesc, setReqDesc] = useState('');
  const [reqObjectives, setReqObjectives] = useState('');
  const [reqBudget, setReqBudget] = useState('$500 – $1,500');
  const [reqDeadline, setReqDeadline] = useState('');
  const [reqDeliverables, setReqDeliverables] = useState('');

  const [revProjectId, setRevProjectId] = useState('');
  const [revDeliverable, setRevDeliverable] = useState('');
  const [revDesc, setRevDesc] = useState('');
  const [revChangeReq, setRevChangeReq] = useState(false);

  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadCategory, setUploadCategory] = useState('client_asset');
  const [uploadProjectId, setUploadProjectId] = useState('');

  const [contractSignNames, setContractSignNames] = useState<Record<number, string>>({});
  const [paymentDrafts, setPaymentDrafts] = useState<Record<number, { amount: string; method: string; ref: string; notes: string }>>({});

  const [profFullName, setProfFullName] = useState('');
  const [profCompany, setProfCompany] = useState('');
  const [profPhone, setProfPhone] = useState('');
  const [profCountry, setProfCountry] = useState('');
  const [profCategory, setProfCategory] = useState('');
  const [profWebsite, setProfWebsite] = useState('');
  const [profDesc, setProfDesc] = useState('');
  const [profPref, setProfPref] = useState('email');

  const [newCoName, setNewCoName] = useState('');
  const [newCoCat, setNewCoCat] = useState('');
  const [newCoWeb, setNewCoWeb] = useState('');

  const showToast = useCallback((kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
    setTimeout(() => setToast(null), 5000);
  }, []);

  useEffect(() => {
    if (!loading && !user) {
      onNavigateSite('/client-login');
    }
  }, [loading, user, onNavigateSite]);

  useEffect(() => {
    if (profile) {
      setProfFullName(profile.fullName);
      setProfCompany(profile.companyName);
      setProfPhone(profile.phone);
      setProfCountry(profile.country);
      setProfCategory(profile.businessCategory);
      setProfWebsite(profile.website);
      setProfDesc(profile.businessDescription);
      setProfPref(profile.contactPreference || 'email');
    }
  }, [profile]);

  const loadTabData = useCallback(async (tab: string) => {
    if (!user) return;
    try {
      if (tab === 'overview') {
        const res = await authFetch('/api/portal/summary');
        const data = await res.json();
        if (res.ok) setSummary(data);
      } else if (tab === 'requests') {
        const res = await authFetch('/api/portal/requests');
        const data = await res.json();
        if (res.ok) setRequests(data.requests ?? []);
      } else if (tab === 'quotations') {
        const res = await authFetch('/api/portal/quotations');
        const data = await res.json();
        if (res.ok) setQuotations(data.quotations ?? []);
      } else if (tab === 'contracts') {
        const res = await authFetch('/api/portal/contracts');
        const data = await res.json();
        if (res.ok) setContracts(data.contracts ?? []);
      } else if (tab === 'projects' || tab === 'revisions' || tab === 'files') {
        const [pRes, rRes, fRes] = await Promise.all([
          authFetch('/api/portal/projects'),
          authFetch('/api/portal/revisions'),
          authFetch('/api/portal/files'),
        ]);
        const [pData, rData, fData] = await Promise.all([pRes.json(), rRes.json(), fRes.json()]);
        if (pRes.ok) {
          setProjects(pData.projects ?? []);
          if (!revProjectId && (pData.projects?.length ?? 0) > 0) {
            setRevProjectId(String(pData.projects[0].id));
          }
        }
        if (rRes.ok) setRevisions(rData.revisions ?? []);
        if (fRes.ok) setFiles(fData.files ?? []);
      } else if (tab === 'invoices') {
        const res = await authFetch('/api/portal/invoices');
        const data = await res.json();
        if (res.ok) setInvoices(data.invoices ?? []);
      } else if (tab === 'packages') {
        const [pRes, sRes] = await Promise.all([
          authFetch('/api/portal/packages'),
          authFetch('/api/portal/subscriptions'),
        ]);
        const [pData, sData] = await Promise.all([pRes.json(), sRes.json()]);
        if (pRes.ok) setPackages(pData.packages ?? []);
        if (sRes.ok) setSubscriptions(sData.subscriptions ?? []);
      } else if (tab === 'notifications') {
        const res = await authFetch('/api/portal/notifications');
        const data = await res.json();
        if (res.ok) setNotifications(data.notifications ?? []);
      } else if (tab === 'support') {
        const res = await authFetch('/api/portal/support-tickets');
        const data = await res.json();
        if (res.ok) setTickets(data.tickets ?? []);
      } else if (tab === 'profile') {
        const res = await authFetch('/api/portal/companies');
        const data = await res.json();
        if (res.ok) setCompanies(data.companies ?? []);
      }
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Unable to refresh portal data.');
    }
  }, [user, revProjectId, showToast]);

  useEffect(() => {
    void loadTabData(activeTab);
  }, [activeTab, loadTabData]);

  async function handleClaimAdmin() {
    setBusy(true);
    try {
      const res = await authFetch('/api/portal/claim-admin', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not claim admin role.');
      await refreshProfile();
      showToast('ok', 'Initial Administrator role activated. Opening Admin Console...');
      onNavigateSite('/admin');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Claim failed.');
    } finally {
      setBusy(false);
    }
  }

  async function submitServiceRequest(status: 'draft' | 'submitted') {
    setBusy(true);
    try {
      const res = await authFetch('/api/portal/requests', {
        method: 'POST',
        body: JSON.stringify({
          divisionName: reqDivision,
          serviceName: reqService,
          description: reqDesc,
          objectives: reqObjectives,
          budgetRange: reqBudget,
          preferredDeadline: reqDeadline,
          requiredDeliverables: reqDeliverables,
          status,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save request.');
      setReqDesc('');
      setReqObjectives('');
      setReqService('');
      setReqDeliverables('');
      showToast('ok', status === 'draft' ? 'Draft saved.' : 'Service request submitted.');
      await loadTabData('requests');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleQuoteDecision(id: number, decision: 'accept' | 'modifications_requested' | 'reject') {
    setBusy(true);
    try {
      const res = await authFetch(`/api/portal/quotations/${id}/respond`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update quotation.');
      showToast('ok', 'Your quotation response has been recorded.');
      await loadTabData('quotations');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleContractAcknowledge(contractId: number) {
    const typedName = (contractSignNames[contractId] || '').trim();
    if (typedName.length < 2) {
      showToast('err', 'Type your full name to acknowledge these contract terms.');
      return;
    }
    setBusy(true);
    try {
      const res = await authFetch(`/api/portal/contracts/${contractId}/respond`, {
        method: 'POST',
        body: JSON.stringify({ action: 'acknowledge_terms', signedByName: typedName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not acknowledge contract.');
      showToast('ok', 'Contract terms acknowledged via authenticated portal session.');
      await loadTabData('contracts');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDownloadFile(fileId: number, originalName: string) {
    try {
      const res = await authFetch(`/api/portal/files/${fileId}/download`);
      if (!res.ok) throw new Error('File download unavailable.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = originalName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Download failed.');
    }
  }

  async function handleUploadFile(e: FormEvent) {
    e.preventDefault();
    if (!uploadFile) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', uploadFile);
      fd.append('category', uploadCategory);
      if (uploadProjectId) fd.append('projectId', uploadProjectId);
      const res = await authFetch('/api/portal/files', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed.');
      setUploadFile(null);
      showToast('ok', 'File uploaded securely to private storage.');
      await loadTabData('files');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmitRevision(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await authFetch('/api/portal/revisions', {
        method: 'POST',
        body: JSON.stringify({
          projectId: Number(revProjectId),
          deliverableRef: revDeliverable,
          description: revDesc,
          isChangeRequest: revChangeReq,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not submit revision.');
      setRevDeliverable('');
      setRevDesc('');
      setRevChangeReq(false);
      showToast('ok', 'Revision request submitted.');
      await loadTabData('revisions');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to submit revision.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmitPayment(invoiceId: number, defaultAmount: string) {
    const draft = paymentDrafts[invoiceId] || { amount: defaultAmount, method: 'mpesa', ref: '', notes: '' };
    setBusy(true);
    try {
      const res = await authFetch(`/api/portal/invoices/${invoiceId}/payments`, {
        method: 'POST',
        body: JSON.stringify({
          amount: draft.amount,
          method: draft.method,
          externalReference: draft.ref,
          clientNotes: draft.notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not submit payment reference.');
      showToast('ok', 'Payment reference submitted for administrator verification.');
      await loadTabData('invoices');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await authFetch('/api/portal/me', {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: profFullName,
          companyName: profCompany,
          phone: profPhone,
          country: profCountry,
          businessCategory: profCategory,
          website: profWebsite,
          businessDescription: profDesc,
          contactPreference: profPref,
        }),
      });
      if (!res.ok) throw new Error('Could not save profile.');
      await refreshProfile();
      showToast('ok', 'Profile saved.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleAddCompany(e: FormEvent) {
    e.preventDefault();
    if (!newCoName.trim()) return;
    setBusy(true);
    try {
      const res = await authFetch('/api/portal/companies', {
        method: 'POST',
        body: JSON.stringify({ name: newCoName.trim(), category: newCoCat.trim(), website: newCoWeb.trim() }),
      });
      if (!res.ok) throw new Error('Could not add company.');
      setNewCoName('');
      setNewCoCat('');
      setNewCoWeb('');
      showToast('ok', 'Company profile added.');
      await loadTabData('profile');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to add company.');
    } finally {
      setBusy(false);
    }
  }

  if (loading || !user || !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] text-sm text-[#435061]">
        Loading your secure BusinessHub Global portal...
      </div>
    );
  }

  const navItems = CLIENT_NAV_ITEMS.map((item) => {
    if (item.id === 'notifications' && summary?.stats.unreadNotifications) {
      return { ...item, badge: summary.stats.unreadNotifications };
    }
    if (item.id === 'messages' && summary?.stats.unreadMessages) {
      return { ...item, badge: summary.stats.unreadMessages };
    }
    return item;
  });

  const inputClass =
    'w-full rounded-md border border-[#D4CDC0] bg-white px-3.5 py-2 text-sm text-[#0D1726] focus:border-[#1E4E8C] focus:outline-none focus:ring-2 focus:ring-[#1E4E8C]/15';

  return (
    <PortalLayout
      sectionLabel="Client Portal"
      title={`Welcome, ${profile.fullName || profile.email.split('@')[0]}`}
      subtitle={profile.companyName || 'Individual Client Account'}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onNavigateSite={onNavigateSite}
      headerActions={
        <button
          type="button"
          onClick={() => setActiveTab('requests')}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          New Request
        </button>
      }
    >
      {toast && (
        <div
          role={toast.kind === 'err' ? 'alert' : 'status'}
          className={`mb-6 rounded-md border px-4 py-3 text-sm ${
            toast.kind === 'err'
              ? 'border-red-200 bg-red-50 text-red-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          {toast.text}
        </div>
      )}

      {!emailVerified && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-xs sm:text-sm text-amber-900">
          <span>Your email address is not yet verified. Check your inbox or request a fresh link.</span>
          <button
            type="button"
            onClick={async () => {
              try {
                await resendVerificationEmail();
                showToast('ok', 'Verification email sent.');
              } catch {
                showToast('err', 'Could not send verification email right now.');
              }
            }}
            className="font-semibold underline cursor-pointer"
          >
            Resend verification email
          </button>
        </div>
      )}

      {canClaimInitialAdmin && profile.role !== 'admin' && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#0D1C33] bg-[#0D1C33] text-white p-5">
          <div className="space-y-1">
            <p className="text-sm font-bold flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#B89352]" />
              First-Run Administrator Setup
            </p>
            <p className="text-xs text-slate-300">
              No administrator exists yet in the database. Claim the initial Administrator role once
              to unlock client management, quotations, contracts, invoices, and catalog sync.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={handleClaimAdmin}
            className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-md bg-[#B89352] text-[#07111F] hover:bg-[#CAA86A] cursor-pointer whitespace-nowrap"
          >
            Claim Initial Admin Role
          </button>
        </div>
      )}

      {/* OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { label: 'Active Projects', value: summary?.stats.activeProjects ?? 0 },
              { label: 'Pending Quotations', value: summary?.stats.pendingQuotations ?? 0 },
              { label: 'Active Contracts', value: summary?.stats.activeContracts ?? 0 },
              { label: 'Outstanding Balance', value: `$${summary?.stats.outstandingBalance ?? '0.00'}` },
              { label: 'Pending Requests', value: summary?.stats.pendingRequests ?? 0 },
              { label: 'Completed Projects', value: summary?.stats.completedProjects ?? 0 },
              { label: 'Unread Messages', value: summary?.stats.unreadMessages ?? 0 },
              { label: 'Unread Notifications', value: summary?.stats.unreadNotifications ?? 0 },
            ].map((kpi) => (
              <div key={kpi.label} className="bg-white border border-[#E5E0D6] rounded-lg p-5">
                <p className="text-xs font-medium text-[#667080]">{kpi.label}</p>
                <p className="font-display text-2xl font-bold text-[#0D1C33] tabular-nums mt-2">
                  {kpi.value}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-[#0D1C33]">Recent Requests</h2>
                <button type="button" onClick={() => setActiveTab('requests')} className="text-xs font-semibold text-[#1E4E8C] cursor-pointer">
                  View all
                </button>
              </div>
              {!summary?.recentRequests.length ? (
                <p className="text-sm text-[#667080]">No service requests yet. Click “New Request” to start a brief.</p>
              ) : (
                <div className="divide-y divide-[#EFECE6]">
                  {summary.recentRequests.map((r) => (
                    <div key={r.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0D1C33] truncate">{r.serviceName || r.divisionName}</p>
                        <p className="text-xs text-[#667080] font-mono">{r.referenceCode}</p>
                      </div>
                      <StatusText status={r.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-4">
              <h2 className="font-display text-base font-bold text-[#0D1C33]">Upcoming Milestones</h2>
              {!summary?.upcomingMilestones.length ? (
                <p className="text-sm text-[#667080]">No upcoming deadlines scheduled yet.</p>
              ) : (
                <div className="divide-y divide-[#EFECE6]">
                  {summary.upcomingMilestones.map((m) => (
                    <div key={m.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                      <div>
                        <p className="font-semibold text-[#0D1C33]">{m.title}</p>
                        <p className="text-xs text-[#667080]">{m.projectName}</p>
                      </div>
                      <span className="text-xs font-mono text-[#435061] tabular-nums">{m.dueDate}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SERVICE REQUESTS */}
      {activeTab === 'requests' && (
        <div className="space-y-8">
          <div className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#0D1C33]">New Service Request</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#364354] mb-1">Service Division</label>
                <select value={reqDivision} onChange={(e) => setReqDivision(e.target.value)} className={inputClass}>
                  {SERVICE_DIVISIONS.map((d) => (
                    <option key={d.slug} value={`${d.code}. ${d.name}`}>{d.code}. {d.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#364354] mb-1">Specific Service</label>
                <input value={reqService} onChange={(e) => setReqService(e.target.value)} placeholder="e.g. E-commerce website" className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#364354] mb-1">Budget Range</label>
                <input value={reqBudget} onChange={(e) => setReqBudget(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#364354] mb-1">Preferred Deadline</label>
                <input type="date" value={reqDeadline} onChange={(e) => setReqDeadline(e.target.value)} className={inputClass} />
              </div>
            </div>
            <textarea rows={3} value={reqDesc} onChange={(e) => setReqDesc(e.target.value)} placeholder="Project description *" className={inputClass} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <textarea rows={2} value={reqObjectives} onChange={(e) => setReqObjectives(e.target.value)} placeholder="Objectives (optional)" className={inputClass} />
              <textarea rows={2} value={reqDeliverables} onChange={(e) => setReqDeliverables(e.target.value)} placeholder="Required deliverables (optional)" className={inputClass} />
            </div>
            <div className="flex flex-wrap gap-3">
              <button type="button" disabled={busy} onClick={() => submitServiceRequest('submitted')} className="px-5 py-2.5 text-sm font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] cursor-pointer">
                Submit Request
              </button>
              <button type="button" disabled={busy} onClick={() => submitServiceRequest('draft')} className="px-4 py-2.5 text-sm font-medium rounded-md border border-[#D4CDC0] text-[#364354] hover:bg-[#FAF9F6] cursor-pointer">
                Save Draft
              </button>
            </div>
          </div>

          <div className="bg-white border border-[#E5E0D6] rounded-lg overflow-hidden">
            <div className="p-5 border-b border-[#E5E0D6] font-display text-base font-bold text-[#0D1C33]">Your Requests</div>
            {requests.length === 0 ? (
              <p className="p-6 text-sm text-[#667080]">No requests submitted yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#FAF9F6] border-b border-[#E5E0D6] text-xs font-semibold text-[#435061]">
                    <tr>
                      <th className="py-3 px-4">Reference</th>
                      <th className="py-3 px-4">Service</th>
                      <th className="py-3 px-4">Budget</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE6]">
                    {requests.map((r) => (
                      <tr key={r.id}>
                        <td className="py-3 px-4 font-mono text-xs">{r.referenceCode}</td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-[#0D1C33]">{r.serviceName || r.divisionName}</p>
                          <p className="text-xs text-[#667080] line-clamp-1">{r.description}</p>
                        </td>
                        <td className="py-3 px-4 text-xs text-[#435061]">{r.budgetRange || '—'}</td>
                        <td className="py-3 px-4"><StatusText status={r.status} /></td>
                        <td className="py-3 px-4 flex gap-3 text-xs">
                          {r.status === 'draft' && (
                            <button
                              type="button"
                              onClick={async () => {
                                await authFetch(`/api/portal/requests/${r.id}`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({ submit: true }),
                                });
                                await loadTabData('requests');
                              }}
                              className="font-semibold text-[#1E4E8C] cursor-pointer"
                            >
                              Submit
                            </button>
                          )}
                          {!['converted_to_project', 'cancelled', 'rejected'].includes(r.status) && (
                            <button
                              type="button"
                              onClick={async () => {
                                await authFetch(`/api/portal/requests/${r.id}`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({ action: 'cancel' }),
                                });
                                await loadTabData('requests');
                              }}
                              className="text-red-700 cursor-pointer"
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
        </div>
      )}

      {/* QUOTATIONS */}
      {activeTab === 'quotations' && (
        <div className="space-y-5">
          {quotations.length === 0 ? (
            <div className="bg-white border border-[#E5E0D6] rounded-lg p-8 text-center text-sm text-[#667080]">
              No quotations issued yet. Submitted service requests appear here once BusinessHub prepares a proposal.
            </div>
          ) : (
            quotations.map((q) => (
              <div key={q.id} className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="font-mono text-xs text-[#667080]">{q.quoteNumber}</p>
                    <h3 className="font-display text-xl font-bold text-[#0D1C33]">{q.title}</h3>
                  </div>
                  <div className="text-right space-y-1">
                    <p className="font-display text-2xl font-bold text-[#0D1C33] tabular-nums">
                      {q.currency} {q.totalAmount}
                    </p>
                    <StatusText status={q.status} />
                  </div>
                </div>
                <p className="text-sm text-[#435061] whitespace-pre-wrap">{q.scope}</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-3 border-y border-slate-100 text-xs">
                  <div><span className="text-[#667080]">Service Fee:</span> <strong className="tabular-nums">{q.currency} {q.serviceFee}</strong></div>
                  <div><span className="text-[#667080]">3rd Party:</span> <strong className="tabular-nums">{q.currency} {q.thirdPartyExpenses}</strong></div>
                  <div><span className="text-[#667080]">Ad Budget:</span> <strong className="tabular-nums">{q.currency} {q.adBudget}</strong></div>
                  <div><span className="text-[#667080]">Tax:</span> <strong className="tabular-nums">{q.currency} {q.taxAmount}</strong></div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      downloadPrintableDocument({
                        fileName: `Quotation-${q.quoteNumber}`,
                        docType: 'Quotation',
                        reference: q.quoteNumber,
                        title: q.title,
                        fields: [
                          { label: 'Client', value: profile.fullName || profile.email },
                          { label: 'Status', value: q.status },
                          { label: 'Duration', value: q.durationLabel || 'As scoped' },
                          { label: 'Valid Until', value: q.validUntil || 'Per agreement' },
                        ],
                        sections: [
                          { heading: 'Scope', content: q.scope },
                          { heading: 'Deliverables', content: q.deliverables },
                          { heading: 'Payment Terms', content: q.paymentTerms },
                        ],
                        totals: [
                          { label: 'Service Fee', value: `${q.currency} ${q.serviceFee}` },
                          { label: 'Third-Party Expenses', value: `${q.currency} ${q.thirdPartyExpenses}` },
                          { label: 'Advertising Budget', value: `${q.currency} ${q.adBudget}` },
                          { label: 'Tax', value: `${q.currency} ${q.taxAmount}` },
                          { label: 'Total Estimate', value: `${q.currency} ${q.totalAmount}`, highlight: true },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#D4CDC0] rounded-md hover:bg-[#FAF9F6] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download Printable Copy
                  </button>
                  {['sent', 'modifications_requested'].includes(q.status) && (
                    <>
                      <button type="button" disabled={busy} onClick={() => handleQuoteDecision(q.id, 'accept')} className="px-4 py-2 text-xs font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] cursor-pointer">
                        Accept Quotation
                      </button>
                      <button type="button" disabled={busy} onClick={() => handleQuoteDecision(q.id, 'modifications_requested')} className="px-3.5 py-2 text-xs font-medium rounded-md border border-amber-300 text-amber-800 hover:bg-amber-50 cursor-pointer">
                        Request Modifications
                      </button>
                      <button type="button" disabled={busy} onClick={() => handleQuoteDecision(q.id, 'reject')} className="px-3.5 py-2 text-xs font-medium rounded-md border border-red-300 text-red-700 hover:bg-red-50 cursor-pointer">
                        Reject
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* CONTRACTS */}
      {activeTab === 'contracts' && (
        <div className="space-y-5">
          {contracts.length === 0 ? (
            <div className="bg-white border border-[#E5E0D6] rounded-lg p-8 text-center text-sm text-[#667080]">
              No contracts available yet.
            </div>
          ) : (
            contracts.map((c) => (
              <div key={c.id} className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="font-mono text-xs text-[#667080]">{c.contractRef}</p>
                    <h3 className="font-display text-xl font-bold text-[#0D1C33]">{c.title}</h3>
                  </div>
                  <div className="text-right space-y-1">
                    <p className="font-display text-xl font-bold tabular-nums">{c.currency} {c.contractValue}</p>
                    <StatusText status={c.status} />
                  </div>
                </div>
                <p className="text-sm text-[#435061] whitespace-pre-wrap">{c.scopeOfWork}</p>
                <div className="text-xs text-[#667080]">
                  Revision limit: {c.revisionLimit} · Schedule: {c.paymentSchedule || 'Per agreement'}
                  {c.signedByName && (
                    <span className="block mt-1 text-emerald-700 font-medium">
                      Acknowledged by {c.signedByName} on {c.signedAt ? new Date(c.signedAt).toLocaleString() : ''} (Authenticated Portal Record — configure e-signature provider for formal cryptographic signing)
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() =>
                      downloadPrintableDocument({
                        fileName: `Contract-${c.contractRef}`,
                        docType: 'Service Contract',
                        reference: c.contractRef,
                        title: c.title,
                        fields: [
                          { label: 'Client', value: profile.fullName || profile.email },
                          { label: 'Contract Value', value: `${c.currency} ${c.contractValue}` },
                          { label: 'Revision Limit', value: String(c.revisionLimit) },
                          { label: 'Status', value: c.status },
                        ],
                        sections: [
                          { heading: 'Scope of Work', content: c.scopeOfWork },
                          { heading: 'Deliverables', content: c.deliverables },
                          { heading: 'Payment Schedule', content: c.paymentSchedule },
                          { heading: 'Cancellation Terms', content: c.cancellationTerms },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#D4CDC0] rounded-md hover:bg-[#FAF9F6] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download Contract Copy
                  </button>
                  {['pending_review', 'awaiting_signature'].includes(c.status) && (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        placeholder="Type full name to accept terms"
                        value={contractSignNames[c.id] || ''}
                        onChange={(e) => setContractSignNames((prev) => ({ ...prev, [c.id]: e.target.value }))}
                        className="rounded-md border border-[#D4CDC0] px-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleContractAcknowledge(c.id)}
                        className="px-4 py-2 text-xs font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] cursor-pointer"
                      >
                        Acknowledge Terms
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* PROJECTS */}
      {activeTab === 'projects' && (
        <div className="space-y-6">
          {projects.length === 0 ? (
            <div className="bg-white border border-[#E5E0D6] rounded-lg p-8 text-center text-sm text-[#667080]">
              No active or completed projects yet. Accepted quotations convert into tracked projects here.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {projects.map((p) => (
                <div key={p.id} className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-xs text-[#667080]">{p.projectRef}</p>
                      <h3 className="font-display text-lg font-bold text-[#0D1C33]">{p.name}</h3>
                    </div>
                    <StatusText status={p.status} />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs text-[#435061] tabular-nums">
                      <span>Progress</span>
                      <span className="font-semibold">{p.progressPct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-[#F2EFE9] overflow-hidden">
                      <div className="h-full bg-[#1E4E8C]" style={{ width: `${p.progressPct}%` }} />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await authFetch(`/api/portal/projects/${p.id}`);
                      if (res.ok) setProjectDetail(await res.json());
                    }}
                    className="text-sm font-semibold text-[#1E4E8C] hover:text-[#0D1C33] cursor-pointer"
                  >
                    Inspect milestones &amp; deliverables
                  </button>
                </div>
              ))}
            </div>
          )}

          {projectDetail && (
            <div className="bg-white border border-[#1E4E8C]/40 rounded-lg p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-[#0D1C33]">
                  {projectDetail.project.name} — Milestones &amp; Tasks
                </h3>
                <button type="button" onClick={() => setProjectDetail(null)} className="text-xs text-[#667080] cursor-pointer">
                  Close
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
                <div>
                  <p className="font-semibold text-[#0D1C33] mb-2">Milestones</p>
                  {projectDetail.milestones.length === 0 ? (
                    <p className="text-xs text-[#667080]">No milestones added yet.</p>
                  ) : (
                    <ul className="space-y-2">
                      {projectDetail.milestones.map((m: any) => (
                        <li key={m.id} className="flex justify-between gap-3 border-b border-slate-100 pb-2">
                          <span>{m.title}</span>
                          <StatusText status={m.status} />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <p className="font-semibold text-[#0D1C33] mb-2">Project Files</p>
                  {projectDetail.files.length === 0 ? (
                    <p className="text-xs text-[#667080]">No files attached yet.</p>
                  ) : (
                    <ul className="space-y-2">
                      {projectDetail.files.map((f: any) => (
                        <li key={f.id} className="flex justify-between gap-3 border-b border-slate-100 pb-2">
                          <span className="truncate">{f.originalName}</span>
                          <button type="button" onClick={() => handleDownloadFile(f.id, f.originalName)} className="text-xs font-semibold text-[#1E4E8C] cursor-pointer">
                            Download
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* REVISIONS */}
      {activeTab === 'revisions' && (
        <div className="space-y-6">
          <form onSubmit={handleSubmitRevision} className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#0D1C33]">Submit Revision or Scope Change</h2>
            {projects.length === 0 ? (
              <p className="text-sm text-[#667080]">Create or await an active project before submitting revision requests.</p>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <select value={revProjectId} onChange={(e) => setRevProjectId(e.target.value)} className={inputClass} required>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>{p.projectRef} — {p.name}</option>
                    ))}
                  </select>
                  <input value={revDeliverable} onChange={(e) => setRevDeliverable(e.target.value)} placeholder="Deliverable reference (e.g. Homepage Banner)" className={inputClass} required />
                </div>
                <textarea rows={3} value={revDesc} onChange={(e) => setRevDesc(e.target.value)} placeholder="Describe the revision needed..." className={inputClass} required />
                <label className="inline-flex items-center gap-2 text-xs text-[#364354]">
                  <input type="checkbox" checked={revChangeReq} onChange={(e) => setRevChangeReq(e.target.checked)} />
                  This request adds new scope beyond the original contract deliverables (Change Request)
                </label>
                <div>
                  <button type="submit" disabled={busy} className="px-5 py-2.5 text-sm font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] cursor-pointer">
                    Submit Revision Request
                  </button>
                </div>
              </>
            )}
          </form>

          <div className="bg-white border border-[#E5E0D6] rounded-lg divide-y divide-[#EFECE6]">
            {revisions.length === 0 ? (
              <p className="p-6 text-sm text-[#667080]">No revision requests submitted.</p>
            ) : (
              revisions.map((rev) => (
                <div key={rev.id} className="p-5 flex flex-wrap justify-between gap-4 text-sm">
                  <div className="space-y-1">
                    <p className="font-semibold text-[#0D1C33]">
                      {rev.deliverableRef} {rev.isChangeRequest ? '· Scope Change Request' : ''}
                    </p>
                    <p className="text-xs text-[#667080]">{rev.projectRef} — {rev.projectName}</p>
                    <p className="text-[#435061]">{rev.description}</p>
                    {rev.adminResponse && (
                      <p className="text-xs text-[#1E4E8C] pt-1">Response: {rev.adminResponse}</p>
                    )}
                  </div>
                  <StatusText status={rev.status} />
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* FILES */}
      {activeTab === 'files' && (
        <div className="space-y-6">
          <form onSubmit={handleUploadFile} className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#0D1C33]">Upload Private File</h2>
            <p className="text-xs text-[#667080]">Allowed: PDF, PNG, JPG, WebP, SVG, Office docs, TXT, ZIP (max 10 MB). Stored outside public folders and served via authenticated downloads.</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <input type="file" onChange={(e) => setUploadFile(e.target.files?.[0] || null)} className="text-sm" required />
              <select value={uploadCategory} onChange={(e) => setUploadCategory(e.target.value)} className={inputClass}>
                <option value="client_asset">Branding / Client Asset</option>
                <option value="brief">Project Brief</option>
                <option value="other">Other Document</option>
              </select>
              <select value={uploadProjectId} onChange={(e) => setUploadProjectId(e.target.value)} className={inputClass}>
                <option value="">General Account File</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.projectRef} — {p.name}</option>
                ))}
              </select>
            </div>
            <button type="submit" disabled={busy || !uploadFile} className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] disabled:opacity-50 cursor-pointer">
              <Upload className="w-4 h-4" />
              Upload Securely
            </button>
          </form>

          <div className="bg-white border border-[#E5E0D6] rounded-lg overflow-hidden">
            {files.length === 0 ? (
              <p className="p-6 text-sm text-[#667080]">No files uploaded yet.</p>
            ) : (
              <div className="divide-y divide-[#EFECE6]">
                {files.map((f) => (
                  <div key={f.id} className="p-4 flex items-center justify-between gap-4 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-[#0D1C33] truncate">{f.originalName}</p>
                      <p className="text-xs text-[#667080]">{f.category.replace(/_/g, ' ')} · {(f.sizeBytes / 1024).toFixed(1)} KB</p>
                    </div>
                    <button type="button" onClick={() => handleDownloadFile(f.id, f.originalName)} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E4E8C] cursor-pointer whitespace-nowrap">
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MESSAGES */}
      {activeTab === 'messages' && <PortalMessagingPanel allowCreate />}

      {/* SUPPORT TICKETS */}
      {activeTab === 'support' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                const res = await authFetch('/api/portal/support-tickets', {
                  method: 'POST',
                  body: JSON.stringify({
                    subject: tktSubject,
                    category: tktCategory,
                    priority: tktPriority,
                    description: tktDesc,
                  }),
                });
                const data = await res.json();
                if (!res.ok) throw new Error(data.error || 'Could not create ticket.');
                setTktSubject('');
                setTktDesc('');
                showToast('ok', `Support ticket ${data.ticket?.ticketRef || ''} submitted.`);
                await loadTabData('support');
              } catch (err) {
                showToast('err', err instanceof Error ? err.message : 'Ticket submission failed.');
              } finally {
                setBusy(false);
              }
            }}
            className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-4"
          >
            <h2 className="font-display text-lg font-bold text-[#0D1C33]">Open Support Ticket</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input value={tktSubject} onChange={(e) => setTktSubject(e.target.value)} placeholder="Subject *" className={inputClass} required />
              <select value={tktCategory} onChange={(e) => setTktCategory(e.target.value)} className={inputClass}>
                <option value="general">General</option>
                <option value="technical">Technical / Website</option>
                <option value="billing">Billing &amp; Invoices</option>
                <option value="campaign">Advertising / Social</option>
                <option value="contract">Contract &amp; Scope</option>
              </select>
              <select value={tktPriority} onChange={(e) => setTktPriority(e.target.value)} className={inputClass}>
                <option value="low">Low Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="high">High Priority</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <textarea rows={3} value={tktDesc} onChange={(e) => setTktDesc(e.target.value)} placeholder="Describe the issue or request in detail (10+ characters) *" className={inputClass} required />
            <button type="submit" disabled={busy} className="px-5 py-2.5 text-sm font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] cursor-pointer">
              Submit Ticket
            </button>
          </form>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 bg-white border border-[#E5E0D6] rounded-lg divide-y divide-[#EFECE6]">
              {tickets.length === 0 ? (
                <p className="p-6 text-sm text-[#667080]">No support tickets opened yet.</p>
              ) : (
                tickets.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={async () => {
                      setSelectedTicket(t);
                      const res = await authFetch(`/api/portal/support-tickets/${t.id}/messages`);
                      if (res.ok) setTicketMsgs((await res.json()).messages ?? []);
                    }}
                    className={`w-full text-left p-4 hover:bg-[#FAF9F6] cursor-pointer ${
                      selectedTicket?.id === t.id ? 'bg-[#FAF9F6]' : ''
                    }`}
                  >
                    <div className="flex justify-between gap-3">
                      <span className="font-mono text-xs text-[#667080]">{t.ticketRef} · {t.category}</span>
                      <StatusText status={t.status} />
                    </div>
                    <p className="font-semibold text-sm text-[#0D1C33] mt-1">{t.subject}</p>
                    <p className="text-xs text-[#667080] line-clamp-1 mt-0.5">{t.description}</p>
                  </button>
                ))
              )}
            </div>

            <div className="lg:col-span-6 bg-white border border-[#E5E0D6] rounded-lg p-5 space-y-4">
              {!selectedTicket ? (
                <p className="text-sm text-[#667080]">Select a ticket to view replies and follow up with BusinessHub Support.</p>
              ) : (
                <>
                  <div>
                    <p className="font-mono text-xs text-[#667080]">{selectedTicket.ticketRef} · {selectedTicket.priority}</p>
                    <h3 className="font-display font-bold text-[#0D1C33]">{selectedTicket.subject}</h3>
                    <p className="text-xs text-[#435061] mt-1 whitespace-pre-wrap">{selectedTicket.description}</p>
                  </div>
                  <div className="space-y-2 max-h-64 overflow-y-auto border-y border-slate-100 py-3">
                    {ticketMsgs.length === 0 ? (
                      <p className="text-xs text-slate-400">No replies yet.</p>
                    ) : (
                      ticketMsgs.map((m) => (
                        <div key={m.id} className="rounded-md bg-[#FAF9F6] border border-[#E5E0D6] p-3 text-xs">
                          <p className="font-semibold text-[#0D1C33]">
                            {m.senderName || m.senderEmail}{' '}
                            <span className="font-normal text-slate-400">{new Date(m.createdAt).toLocaleString()}</span>
                          </p>
                          <p className="text-[#364354] mt-1 whitespace-pre-wrap">{m.body}</p>
                        </div>
                      ))
                    )}
                  </div>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!tktReply.trim()) return;
                      const res = await authFetch(`/api/portal/support-tickets/${selectedTicket.id}/messages`, {
                        method: 'POST',
                        body: JSON.stringify({ body: tktReply }),
                      });
                      if (res.ok) {
                        setTktReply('');
                        const mRes = await authFetch(`/api/portal/support-tickets/${selectedTicket.id}/messages`);
                        if (mRes.ok) setTicketMsgs((await mRes.json()).messages ?? []);
                        await loadTabData('support');
                      }
                    }}
                    className="flex gap-2"
                  >
                    <input value={tktReply} onChange={(e) => setTktReply(e.target.value)} placeholder="Write a reply..." className={inputClass} />
                    <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-md bg-[#0D1C33] text-white cursor-pointer whitespace-nowrap">
                      Send
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* INVOICES */}
      {activeTab === 'invoices' && (
        <div className="space-y-5">
          {invoices.length === 0 ? (
            <div className="bg-white border border-[#E5E0D6] rounded-lg p-8 text-center text-sm text-[#667080]">
              No invoices issued yet.
            </div>
          ) : (
            invoices.map((inv) => {
              const due = Math.max(0, Number(inv.totalAmount) - Number(inv.paidAmount)).toFixed(2);
              const draft = paymentDrafts[inv.id] || { amount: due, method: 'mpesa', ref: '', notes: '' };
              return (
                <div key={inv.id} className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="font-mono text-xs text-[#667080]">{inv.invoiceNumber}</p>
                      <h3 className="font-display text-lg font-bold text-[#0D1C33]">{inv.serviceDescription}</h3>
                      <p className="text-xs text-[#667080] mt-1">Due: {inv.dueDate || 'Per terms'}</p>
                    </div>
                    <div className="text-right space-y-1">
                      <p className="font-display text-2xl font-bold tabular-nums">{inv.currency} {inv.totalAmount}</p>
                      <p className="text-xs text-[#667080] tabular-nums">Balance: {inv.currency} {due}</p>
                      <StatusText status={inv.status} />
                    </div>
                  </div>
                  <p className="text-xs text-[#435061] bg-[#FAF9F6] border border-[#E5E0D6] rounded-md p-3">
                    {inv.paymentInstructions}
                  </p>
                  <div className="flex flex-wrap gap-3 items-center">
                    <button
                      type="button"
                      onClick={() =>
                        downloadPrintableDocument({
                          fileName: `Invoice-${inv.invoiceNumber}`,
                          docType: 'Invoice',
                          reference: inv.invoiceNumber,
                          title: inv.serviceDescription,
                          fields: [
                            { label: 'Billed To', value: profile.fullName || profile.email },
                            { label: 'Due Date', value: inv.dueDate || 'Per terms' },
                            { label: 'Status', value: inv.status },
                            { label: 'Currency', value: inv.currency },
                          ],
                          sections: [{ heading: 'Payment Instructions', content: inv.paymentInstructions }],
                          totals: [
                            { label: 'Subtotal', value: `${inv.currency} ${inv.subtotal}` },
                            { label: 'Tax', value: `${inv.currency} ${inv.taxAmount}` },
                            { label: 'Total', value: `${inv.currency} ${inv.totalAmount}` },
                            { label: 'Paid', value: `${inv.currency} ${inv.paidAmount}` },
                            { label: 'Balance Due', value: `${inv.currency} ${due}`, highlight: true },
                          ],
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#D4CDC0] rounded-md hover:bg-[#FAF9F6] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download Invoice Copy
                    </button>
                  </div>
                  {Number(due) > 0 && inv.status !== 'cancelled' && (
                    <div className="pt-4 border-t border-slate-100 space-y-3">
                      <p className="text-xs font-semibold text-[#364354]">
                        Submit Payment Reference (Verified by Admin — does not auto-mark invoice paid)
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                        <input
                          type="number"
                          step="0.01"
                          value={draft.amount}
                          onChange={(e) => setPaymentDrafts((p) => ({ ...p, [inv.id]: { ...draft, amount: e.target.value } }))}
                          placeholder="Amount"
                          className={inputClass}
                        />
                        <select
                          value={draft.method}
                          onChange={(e) => setPaymentDrafts((p) => ({ ...p, [inv.id]: { ...draft, method: e.target.value } }))}
                          className={inputClass}
                        >
                          <option value="mpesa">M-Pesa (Pending Gateway)</option>
                          <option value="bank_transfer">Bank Transfer</option>
                          <option value="card">Card / Online</option>
                        </select>
                        <input
                          type="text"
                          value={draft.ref}
                          onChange={(e) => setPaymentDrafts((p) => ({ ...p, [inv.id]: { ...draft, ref: e.target.value } }))}
                          placeholder="Transaction Reference *"
                          className={inputClass}
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleSubmitPayment(inv.id, due)}
                          className="px-4 py-2 text-xs font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] cursor-pointer"
                        >
                          Submit for Verification
                        </button>
                      </div>
                    </div>
                  )}
                  {inv.payments?.length > 0 && (
                    <div className="pt-3 border-t border-slate-100 text-xs space-y-1.5">
                      <p className="font-semibold text-[#435061]">Recorded Payments</p>
                      {inv.payments.map((pay: any) => (
                        <div key={pay.id} className="flex justify-between gap-4">
                          <span className="font-mono">{pay.externalReference} · {pay.method} · {pay.currency} {pay.amount}</span>
                          <StatusText status={pay.status} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* PACKAGES & SUBSCRIPTIONS */}
      {activeTab === 'packages' && (
        <div className="space-y-8">
          <div className="space-y-3">
            <h2 className="font-display text-lg font-bold text-[#0D1C33]">Your Subscriptions &amp; Package Requests</h2>
            {subscriptions.length === 0 ? (
              <p className="text-sm text-[#667080]">No active subscriptions yet.</p>
            ) : (
              <div className="bg-white border border-[#E5E0D6] rounded-lg divide-y divide-[#EFECE6]">
                {subscriptions.map((s) => (
                  <div key={s.id} className="p-4 flex flex-wrap justify-between items-center gap-4 text-sm">
                    <div>
                      <p className="font-semibold text-[#0D1C33]">{s.packageName}</p>
                      <p className="text-xs text-[#667080]">{s.billingCycle} · {s.agreedPrice ? `${s.currency} ${s.agreedPrice}` : 'Custom quote'}</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <StatusText status={s.status} />
                      {s.status === 'active' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await authFetch(`/api/portal/subscriptions/${s.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ action: 'request_cancel' }),
                            });
                            await loadTabData('packages');
                          }}
                          className="text-xs text-red-700 cursor-pointer"
                        >
                          Request cancellation
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {packages.map((pkg) => (
              <div key={pkg.id} className="bg-white border border-[#E5E0D6] rounded-lg p-6 flex flex-col justify-between gap-5">
                <div className="space-y-2">
                  <p className="text-xs text-[#667080] capitalize">{pkg.billingModel.replace('-', ' ')}</p>
                  <h3 className="font-display text-lg font-bold text-[#0D1C33]">{pkg.name}</h3>
                  <p className="font-display text-2xl font-bold tabular-nums">
                    {pkg.priceAmount ? `${pkg.currency} ${pkg.priceAmount}` : 'Custom Quote'}
                  </p>
                  <p className="text-xs text-[#435061]">{pkg.description}</p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    const res = await authFetch('/api/portal/subscriptions', {
                      method: 'POST',
                      body: JSON.stringify({ servicePackageId: pkg.id }),
                    });
                    if (res.ok) {
                      showToast('ok', `Requested ${pkg.name}. BusinessHub will confirm before billing.`);
                      await loadTabData('packages');
                    }
                  }}
                  className="w-full py-2.5 px-4 text-xs font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] cursor-pointer"
                >
                  Request Package
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* NOTIFICATIONS */}
      {activeTab === 'notifications' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={async () => {
                await authFetch('/api/portal/notifications/read-all', { method: 'POST' });
                await loadTabData('notifications');
                await loadTabData('overview');
              }}
              className="text-xs font-semibold text-[#1E4E8C] cursor-pointer"
            >
              Mark all as read
            </button>
          </div>
          <div className="bg-white border border-[#E5E0D6] rounded-lg divide-y divide-[#EFECE6]">
            {notifications.length === 0 ? (
              <p className="p-6 text-sm text-[#667080]">You have no notifications yet.</p>
            ) : (
              notifications.map((n) => (
                <div key={n.id} className={`p-4 flex justify-between gap-4 ${n.isRead ? '' : 'bg-[#1E4E8C]/[0.03]'}`}>
                  <div className="space-y-0.5 text-sm">
                    <p className="font-semibold text-[#0D1C33]">{n.title}</p>
                    <p className="text-xs text-[#435061]">{n.body}</p>
                    <p className="text-[11px] text-slate-400 tabular-nums">{new Date(n.createdAt).toLocaleString()}</p>
                  </div>
                  {!n.isRead && (
                    <button
                      type="button"
                      onClick={async () => {
                        await authFetch(`/api/portal/notifications/${n.id}/read`, { method: 'POST' });
                        await loadTabData('notifications');
                      }}
                      className="text-xs font-semibold text-[#1E4E8C] shrink-0 cursor-pointer"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* PROFILE & COMPANIES */}
      {activeTab === 'profile' && (
        <div className="space-y-8">
          <form onSubmit={handleSaveProfile} className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#0D1C33]">Account Profile</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input value={profFullName} onChange={(e) => setProfFullName(e.target.value)} placeholder="Full name" className={inputClass} />
              <input value={profCompany} onChange={(e) => setProfCompany(e.target.value)} placeholder="Primary company name" className={inputClass} />
              <input value={profPhone} onChange={(e) => setProfPhone(e.target.value)} placeholder="Phone" className={inputClass} />
              <input value={profCountry} onChange={(e) => setProfCountry(e.target.value)} placeholder="Country" className={inputClass} />
              <input value={profCategory} onChange={(e) => setProfCategory(e.target.value)} placeholder="Business category" className={inputClass} />
              <input value={profWebsite} onChange={(e) => setProfWebsite(e.target.value)} placeholder="Website URL" className={inputClass} />
              <select value={profPref} onChange={(e) => setProfPref(e.target.value)} className={inputClass}>
                <option value="email">Prefer Email</option>
                <option value="phone">Prefer Phone</option>
                <option value="whatsapp">Prefer WhatsApp</option>
              </select>
            </div>
            <textarea rows={3} value={profDesc} onChange={(e) => setProfDesc(e.target.value)} placeholder="Business description" className={inputClass} />
            <button type="submit" disabled={busy} className="px-5 py-2.5 text-sm font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] cursor-pointer">
              Save Profile
            </button>
          </form>

          <div className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#0D1C33]">Additional Business Profiles</h2>
            <form onSubmit={handleAddCompany} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input value={newCoName} onChange={(e) => setNewCoName(e.target.value)} placeholder="Company name *" className={inputClass} required />
              <input value={newCoCat} onChange={(e) => setNewCoCat(e.target.value)} placeholder="Category" className={inputClass} />
              <input value={newCoWeb} onChange={(e) => setNewCoWeb(e.target.value)} placeholder="Website" className={inputClass} />
              <button type="submit" disabled={busy} className="px-4 py-2 text-sm font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] cursor-pointer">
                Add Company
              </button>
            </form>
            {companies.length > 0 && (
              <div className="divide-y divide-[#EFECE6]">
                {companies.map((c) => (
                  <div key={c.id} className="py-3 flex justify-between items-center text-sm">
                    <div>
                      <p className="font-semibold text-[#0D1C33]">{c.name}</p>
                      <p className="text-xs text-[#667080]">{c.category} {c.website ? `· ${c.website}` : ''}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await authFetch(`/api/portal/companies/${c.id}`, { method: 'DELETE' });
                        await loadTabData('profile');
                      }}
                      className="text-xs text-red-700 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* PHASE 4: CLIENT AI GROWTH ASSISTANT */}
      {activeTab === 'ai-assistant' && <ClientAiAssistantView onToast={showToast} />}
    </PortalLayout>
  );
}
