import { RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { buildAdminNavItems, PortalLayout } from '../../components/PortalLayout';
import { PortalMessagingPanel } from '../../components/PortalMessagingPanel';
import { StatusText } from '../../components/StatusText';
import { useAuth } from '../../lib/authContext';
import { authFetch } from '../../lib/firebase';
import { ControlCenterView } from '../ops/ControlCenterView';
import { CrmSalesView } from '../ops/CrmSalesView';
import { DepartmentsTeamView } from '../ops/DepartmentsTeamView';
import { FinanceControlView } from '../ops/FinanceControlView';
import { GrowthStudioView } from '../ops/GrowthStudioView';
import { InternalCommsAutomationView } from '../ops/InternalCommsAutomationView';
import { ProjectOpsView } from '../ops/ProjectOpsView';
import { SupportKnowledgeView } from '../ops/SupportKnowledgeView';
import { TaskBoardView } from '../ops/TaskBoardView';
import { AiClientAnalysisView } from '../ai/AiClientAnalysisView';
import { AiContentSeoView } from '../ai/AiContentSeoView';
import { AiIntelligenceView } from '../ai/AiIntelligenceView';
import { AiLeadsProposalsView } from '../ai/AiLeadsProposalsView';
import { AiMarketingIntegrationsView } from '../ai/AiMarketingIntegrationsView';
import { AiProviderAdminView } from '../ai/AiProviderAdminView';
import { AiReportsKnowledgeView } from '../ai/AiReportsKnowledgeView';
import { KenyaMarketplaceAdminView } from '../marketplace/KenyaMarketplaceAdminView';
import { GlobalMarketplaceAdminView } from '../global/GlobalMarketplaceAdminView';

interface AdminPortalPageProps {
  onNavigateSite: (path: string) => void;
  initialTab?: string;
}

export function AdminPortalPage({ onNavigateSite, initialTab = 'overview' }: AdminPortalPageProps) {
  const { user, profile, loading } = useAuth();
  const [activeTab, setActiveTab] = useState(initialTab);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const [permissions, setPermissions] = useState<string[] | undefined>(undefined);
  const [roleLabel, setRoleLabel] = useState<string>('');
  const [clientsList, setClientsList] = useState<any[]>([]);
  const defaultTabApplied = useRef(false);

  const [overview, setOverview] = useState<any | null>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [inquiries, setInquiries] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [quotations, setQuotations] = useState<any[]>([]);
  const [contracts, setContracts] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [revisions, setRevisions] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  // Admin creation forms
  const [qtClientId, setQtClientId] = useState('');
  const [qtTitle, setQtTitle] = useState('');
  const [qtScope, setQtScope] = useState('');
  const [qtFee, setQtFee] = useState('1200');
  const [qtTax, setQtTax] = useState('0');
  const [qtDuration, setQtDuration] = useState('4 weeks');

  const [ctrClientId, setCtrClientId] = useState('');
  const [ctrTitle, setCtrTitle] = useState('');
  const [ctrScope, setCtrScope] = useState('');
  const [ctrValue, setCtrValue] = useState('1200');
  const [ctrRevisions, setCtrRevisions] = useState('2');

  const [invClientId, setInvClientId] = useState('');
  const [invDesc, setInvDesc] = useState('');
  const [invSubtotal, setInvSubtotal] = useState('600');
  const [invTax, setInvTax] = useState('0');
  const [invDue, setInvDue] = useState('');

  const [mpesaPaybill, setMpesaPaybill] = useState('');
  const [bankInstructions, setBankInstructions] = useState('');

  const showToast = useCallback((kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
    setTimeout(() => setToast(null), 5000);
  }, []);

  useEffect(() => {
    if (!loading && !user) {
      onNavigateSite('/client-login');
    } else if (!loading && profile && profile.role === 'client') {
      onNavigateSite('/portal');
    }
  }, [loading, user, profile, onNavigateSite]);

  useEffect(() => {
    if (loading || !user || !profile || profile.role === 'client') return;
    void (async () => {
      try {
        const res = await authFetch('/api/ops/me-permissions');
        if (!res.ok) return;
        const data = await res.json();
        const perms: string[] = Array.isArray(data.permissions) ? data.permissions : [];
        setPermissions(perms);
        if (data.roleLabel) setRoleLabel(String(data.roleLabel));
        if (!defaultTabApplied.current && initialTab === 'overview') {
          defaultTabApplied.current = true;
          if (perms.includes('control_center.view')) {
            setActiveTab('control-center');
          } else if (perms.includes('tasks.view_assigned') || perms.includes('tasks.view_all')) {
            setActiveTab('tasks');
          }
        }
      } catch {
        // Fallback cleanly to legacy role checks if network hiccups
      }
    })();
  }, [loading, user, profile, initialTab]);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const hasPerm = useCallback(
    (perm: string) => {
      if (permissions) return permissions.includes(perm);
      return profile?.role === 'admin';
    },
    [permissions, profile]
  );

  const loadTab = useCallback(async (tab: string) => {
    if (!user || !profile || profile.role === 'client') return;
    const isAdmin = profile.role === 'admin';
    try {
      if (tab === 'overview') {
        const res = await authFetch('/api/admin/overview');
        if (res.ok) setOverview(await res.json());
      } else if (tab === 'users' && isAdmin) {
        const res = await authFetch('/api/admin/users');
        const data = await res.json();
        if (res.ok) setUsers(data.users ?? []);
      } else if (tab === 'inquiries' && isAdmin) {
        const res = await authFetch('/api/admin/public-inquiries');
        const data = await res.json();
        if (res.ok) setInquiries(data.inquiries ?? []);
      } else if (tab === 'requests' && isAdmin) {
        const res = await authFetch('/api/admin/requests');
        const data = await res.json();
        if (res.ok) setRequests(data.requests ?? []);
      } else if (tab === 'quotations' && isAdmin) {
        const [qRes, uRes] = await Promise.all([
          authFetch('/api/admin/quotations'),
          authFetch('/api/admin/users'),
        ]);
        const [qData, uData] = await Promise.all([qRes.json(), uRes.json()]);
        if (qRes.ok) setQuotations(qData.quotations ?? []);
        if (uRes.ok) setUsers(uData.users ?? []);
      } else if (tab === 'contracts' && isAdmin) {
        const [cRes, uRes] = await Promise.all([
          authFetch('/api/admin/contracts'),
          authFetch('/api/admin/users'),
        ]);
        const [cData, uData] = await Promise.all([cRes.json(), uRes.json()]);
        if (cRes.ok) setContracts(cData.contracts ?? []);
        if (uRes.ok) setUsers(uData.users ?? []);
      } else if (tab === 'projects') {
        const res = await authFetch('/api/admin/projects');
        const data = await res.json();
        if (res.ok) setProjects(data.projects ?? []);
      } else if (tab === 'revisions') {
        const res = await authFetch('/api/admin/revisions');
        const data = await res.json();
        if (res.ok) setRevisions(data.revisions ?? []);
      } else if (tab === 'invoices' && (isAdmin || hasPerm('finance.view') || hasPerm('invoices.manage') || hasPerm('payments.reconcile'))) {
        const [iRes, pRes, cRes] = await Promise.all([
          authFetch('/api/admin/invoices'),
          authFetch('/api/admin/payments'),
          authFetch('/api/ops/clients-list'),
        ]);
        const [iData, pData, cData] = await Promise.all([iRes.json(), pRes.json(), cRes.json()]);
        if (iRes.ok) setInvoices(iData.invoices ?? []);
        if (pRes.ok) setPayments(pData.payments ?? []);
        if (cRes.ok) setClientsList(cData.clients ?? []);
      } else if (tab === 'subscriptions' && isAdmin) {
        const res = await authFetch('/api/admin/subscriptions');
        const data = await res.json();
        if (res.ok) setSubscriptions(data.subscriptions ?? []);
      } else if (tab === 'audit' && isAdmin) {
        const res = await authFetch('/api/admin/audit-logs');
        const data = await res.json();
        if (res.ok) setAuditLogs(data.logs ?? []);
      } else if (tab === 'settings' && isAdmin) {
        const res = await authFetch('/api/admin/settings');
        const data = await res.json();
        if (res.ok) {
          const billing = (data.settings ?? []).find((s: any) => s.key === 'billing');
          if (billing?.value) {
            setMpesaPaybill(String(billing.value.mpesaPaybill ?? ''));
            setBankInstructions(String(billing.value.bankInstructions ?? ''));
          }
        }
      }
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to load data.');
    }
  }, [user, profile, hasPerm, showToast]);

  useEffect(() => {
    void loadTab(activeTab);
  }, [activeTab, loadTab]);

  async function handleSyncCatalog() {
    setBusy(true);
    try {
      const res = await authFetch('/api/admin/sync-catalog', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Sync failed.');
      showToast(
        'ok',
        `Synced: ${data.categories} divisions, ${data.services} services, ${data.packages} packages, ${data.departmentsSeeded ?? 0} new departments.`
      );
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Sync failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateQuote(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await authFetch('/api/admin/quotations', {
        method: 'POST',
        body: JSON.stringify({
          clientId: Number(qtClientId),
          title: qtTitle,
          scope: qtScope,
          serviceFee: qtFee,
          taxAmount: qtTax,
          durationLabel: qtDuration,
          status: 'sent',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not create quotation.');
      setQtTitle('');
      setQtScope('');
      showToast('ok', 'Quotation created and sent to client.');
      await loadTab('quotations');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateContract(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await authFetch('/api/admin/contracts', {
        method: 'POST',
        body: JSON.stringify({
          clientId: Number(ctrClientId),
          title: ctrTitle,
          scopeOfWork: ctrScope,
          contractValue: ctrValue,
          revisionLimit: Number(ctrRevisions),
          status: 'awaiting_signature',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not create contract.');
      setCtrTitle('');
      setCtrScope('');
      showToast('ok', 'Contract issued to client.');
      await loadTab('contracts');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateInvoice(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await authFetch('/api/admin/invoices', {
        method: 'POST',
        body: JSON.stringify({
          clientId: Number(invClientId),
          serviceDescription: invDesc,
          subtotal: invSubtotal,
          taxAmount: invTax,
          dueDate: invDue,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not issue invoice.');
      setInvDesc('');
      showToast('ok', 'Invoice issued.');
      await loadTab('invoices');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed.');
    } finally {
      setBusy(false);
    }
  }

  if (loading || !user || !profile || profile.role === 'client') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] text-sm text-[#435061]">
        Verifying workspace permissions...
      </div>
    );
  }

  const isAdmin = profile.role === 'admin';
  const clientUsers = users.filter((u) => u.role === 'client');
  const billingClients = clientsList.length > 0 ? clientsList : clientUsers;
  const canViewBilling = isAdmin || hasPerm('finance.view') || hasPerm('invoices.manage') || hasPerm('payments.reconcile');
  const canManageInvoices = isAdmin || hasPerm('invoices.manage');
  const canReconcilePayments = isAdmin || hasPerm('payments.reconcile');

  const growthAllowed: Array<'campaigns' | 'social' | 'creative' | 'documents' | 'applications'> = [];
  if (hasPerm('campaigns.view')) growthAllowed.push('campaigns');
  if (hasPerm('social.view')) growthAllowed.push('social');
  if (hasPerm('creative.view')) growthAllowed.push('creative');
  if (hasPerm('documents.view')) growthAllowed.push('documents');
  if (hasPerm('applications.view')) growthAllowed.push('applications');

  const inputClass =
    'w-full rounded-md border border-[#D4CDC0] bg-white px-3.5 py-2 text-sm text-[#0D1726] focus:border-[#1E4E8C] focus:outline-none focus:ring-2 focus:ring-[#1E4E8C]/15';

  return (
    <PortalLayout
      sectionLabel={isAdmin ? 'Admin Control Center' : roleLabel || 'Staff Workspace'}
      title={isAdmin ? 'Enterprise Operations & Agency OS' : roleLabel || 'Internal Operations Workspace'}
      subtitle={`${profile.email}${profile.staffIdCode ? ` · ${profile.staffIdCode}` : ''}`}
      navItems={buildAdminNavItems(profile.role, permissions)}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onNavigateSite={onNavigateSite}
      headerActions={
        isAdmin ? (
          <button
            type="button"
            disabled={busy}
            onClick={handleSyncCatalog}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md border border-[#D4CDC0] bg-white text-[#0D1C33] hover:bg-[#FAF9F6] cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Sync Catalog &amp; Depts
          </button>
        ) : undefined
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

      {/* PHASE 3 MASTER CONTROL CENTER & AGENCY OPS MODULES */}
      {activeTab === 'control-center' && hasPerm('control_center.view') && (
        <ControlCenterView onToast={showToast} />
      )}

      {activeTab === 'departments' && (hasPerm('departments.view') || hasPerm('team.view')) && (
        <DepartmentsTeamView
          onToast={showToast}
          canManageDepts={hasPerm('departments.manage')}
          canManageTeam={hasPerm('team.manage')}
          canInvite={hasPerm('team.invite')}
        />
      )}

      {(activeTab === 'projects-ops' || (activeTab === 'projects' && (hasPerm('projects.view_all') || hasPerm('projects.view_assigned')))) && (
        <ProjectOpsView onToast={showToast} canManage={hasPerm('projects.manage')} />
      )}

      {activeTab === 'tasks' && (hasPerm('tasks.view_all') || hasPerm('tasks.view_assigned')) && (
        <TaskBoardView onToast={showToast} canManage={hasPerm('tasks.manage')} />
      )}

      {activeTab === 'crm' && (hasPerm('crm.view') || hasPerm('sales.view')) && (
        <CrmSalesView
          onToast={showToast}
          canManageCrm={hasPerm('crm.manage')}
          canManageSales={hasPerm('sales.manage')}
        />
      )}

      {activeTab === 'growth' && growthAllowed.length > 0 && (
        <GrowthStudioView
          onToast={showToast}
          allowedSections={growthAllowed}
          defaultSection={growthAllowed[0]}
        />
      )}

      {activeTab === 'finance' && hasPerm('finance.view') && (
        <FinanceControlView onToast={showToast} canManage={hasPerm('finance.manage')} />
      )}

      {(activeTab === 'support' || activeTab === 'knowledge') &&
        (hasPerm('support.view') || hasPerm('knowledge.view')) && (
          <SupportKnowledgeView
            key={activeTab}
            onToast={showToast}
            defaultTab={activeTab === 'knowledge' ? 'knowledge' : 'support'}
            canManageSupport={hasPerm('support.manage')}
            canManageKnowledge={hasPerm('knowledge.manage')}
          />
        )}

      {(activeTab === 'comms' || activeTab === 'automations' || activeTab === 'reports') && (
        <InternalCommsAutomationView
          key={activeTab}
          onToast={showToast}
          defaultTab={activeTab === 'automations' ? 'automations' : activeTab === 'reports' ? 'reports' : 'comms'}
          canManageAnnouncements={hasPerm('announcements.manage')}
          canViewAutomations={hasPerm('automations.view')}
          canManageAutomations={hasPerm('automations.manage')}
          canExportReports={hasPerm('reports.export')}
          canViewFinance={hasPerm('finance.view')}
        />
      )}

      {/* PHASE 4 AI & BUSINESS GROWTH INTELLIGENCE MODULES */}
      {activeTab === 'ai-bi' && (hasPerm('ai.intelligence.view') || hasPerm('ai.assistant.use')) && (
        <AiIntelligenceView
          onToast={showToast}
          canViewBi={hasPerm('ai.intelligence.view')}
          canUseAssistant={hasPerm('ai.assistant.use')}
        />
      )}

      {activeTab === 'ai-client-analysis' && hasPerm('ai.analysis.manage') && (
        <AiClientAnalysisView
          onToast={showToast}
          canApprove={hasPerm('ai.analysis.approve')}
        />
      )}

      {activeTab === 'ai-marketing' && (hasPerm('ai.content.use') || hasPerm('ai.integrations.manage')) && (
        <AiMarketingIntegrationsView
          onToast={showToast}
          canUseContent={hasPerm('ai.content.use')}
          canManageIntegrations={hasPerm('ai.integrations.manage')}
        />
      )}

      {activeTab === 'ai-content-seo' && (hasPerm('ai.content.use') || hasPerm('ai.seo.manage')) && (
        <AiContentSeoView
          onToast={showToast}
          canUseContent={hasPerm('ai.content.use')}
          canManageSeo={hasPerm('ai.seo.manage')}
        />
      )}

      {activeTab === 'ai-leads-proposals' && (hasPerm('ai.leads.manage') || hasPerm('ai.proposals.manage')) && (
        <AiLeadsProposalsView
          onToast={showToast}
          canManageLeads={hasPerm('ai.leads.manage')}
          canManageProposals={hasPerm('ai.proposals.manage')}
        />
      )}

      {activeTab === 'ai-reports-rag' && (hasPerm('ai.reports.manage') || hasPerm('knowledge.view') || hasPerm('automations.view')) && (
        <AiReportsKnowledgeView
          onToast={showToast}
          canManageReports={hasPerm('ai.reports.manage')}
          canViewKnowledge={hasPerm('knowledge.view')}
          canManageKnowledge={hasPerm('knowledge.manage')}
          canViewWorkflows={hasPerm('automations.view')}
          canManageWorkflows={hasPerm('automations.manage')}
        />
      )}

      {activeTab === 'ai-provider' && hasPerm('ai.admin.manage') && (
        <AiProviderAdminView onToast={showToast} />
      )}

      {activeTab === 'kenya-marketplace' && hasPerm('marketplace.manage') && (
        <KenyaMarketplaceAdminView
          onToast={showToast}
          canVerifyProviders={hasPerm('marketplace.providers.verify')}
        />
      )}

      {activeTab === 'international-marketplace' && hasPerm('intl_marketplace.manage') && (
        <GlobalMarketplaceAdminView onToast={showToast} />
      )}

      {/* OVERVIEW */}
      {activeTab === 'overview' && overview && (
        <div className="space-y-8">
          {isAdmin ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                { label: 'Total Clients', value: overview.stats.totalClients },
                { label: 'Pending Requests', value: overview.stats.pendingRequests },
                { label: 'Pending Quotations', value: overview.stats.pendingQuotations },
                { label: 'Active Contracts', value: overview.stats.activeContracts },
                { label: 'Active Projects', value: overview.stats.activeProjects },
                { label: 'Completed Projects', value: overview.stats.completedProjects },
                { label: 'Outstanding Invoices', value: `$${overview.stats.outstandingBalance}` },
                { label: 'Verified Payments', value: `$${overview.stats.verifiedPaymentsTotal}` },
              ].map((kpi) => (
                <div key={kpi.label} className="bg-white border border-[#E5E0D6] rounded-lg p-5">
                  <p className="text-xs font-medium text-[#667080]">{kpi.label}</p>
                  <p className="font-display text-2xl font-bold text-[#0D1C33] tabular-nums mt-2">
                    {kpi.value}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {[
                { label: 'Assigned Projects', value: overview.stats.assignedProjects },
                { label: 'Active Projects', value: overview.stats.activeProjects },
                { label: 'Completed Projects', value: overview.stats.completedProjects },
              ].map((kpi) => (
                <div key={kpi.label} className="bg-white border border-[#E5E0D6] rounded-lg p-5">
                  <p className="text-xs font-medium text-[#667080]">{kpi.label}</p>
                  <p className="font-display text-2xl font-bold text-[#0D1C33] tabular-nums mt-2">
                    {kpi.value}
                  </p>
                </div>
              ))}
            </div>
          )}

          {isAdmin && (
            <div className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-3">
              <h2 className="font-display text-base font-bold text-[#0D1C33]">Recent Audit Activity</h2>
              {!overview.recentActivity?.length ? (
                <p className="text-sm text-[#667080]">No recorded events yet.</p>
              ) : (
                <div className="divide-y divide-[#EFECE6] text-sm">
                  {overview.recentActivity.map((log: any) => (
                    <div key={log.id} className="py-2.5 flex justify-between gap-4">
                      <div>
                        <span className="font-mono text-xs text-[#1E4E8C] mr-2">{log.action}</span>
                        <span className="text-[#435061]">{log.actorEmail}</span>
                      </div>
                      <span className="text-xs text-slate-400 tabular-nums">
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* PUBLIC INQUIRIES */}
      {activeTab === 'inquiries' && isAdmin && (
        <div className="bg-white border border-[#E5E0D6] rounded-lg overflow-hidden">
          {inquiries.length === 0 ? (
            <p className="p-6 text-sm text-[#667080]">No public website inquiries logged yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#FAF9F6] border-b border-[#E5E0D6] text-xs font-semibold text-[#435061]">
                  <tr>
                    <th className="py-3 px-4">Ref</th>
                    <th className="py-3 px-4">Client</th>
                    <th className="py-3 px-4">Service</th>
                    <th className="py-3 px-4">Description</th>
                    <th className="py-3 px-4">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE6]">
                  {inquiries.map((inq) => (
                    <tr key={inq.id}>
                      <td className="py-3 px-4 font-mono text-xs">{inq.referenceCode}</td>
                      <td className="py-3 px-4">
                        <p className="font-medium">{inq.clientName}</p>
                        <p className="text-xs text-[#667080]">{inq.email}</p>
                      </td>
                      <td className="py-3 px-4 text-xs">{inq.serviceCategory || inq.type}</td>
                      <td className="py-3 px-4 text-xs text-[#435061] max-w-xs truncate">{inq.projectDescription}</td>
                      <td className="py-3 px-4 text-xs text-slate-400 tabular-nums">{new Date(inq.createdAt).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SERVICE REQUESTS */}
      {activeTab === 'requests' && isAdmin && (
        <div className="bg-white border border-[#E5E0D6] rounded-lg overflow-hidden">
          {requests.length === 0 ? (
            <p className="p-6 text-sm text-[#667080]">No client portal service requests yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#FAF9F6] border-b border-[#E5E0D6] text-xs font-semibold text-[#435061]">
                  <tr>
                    <th className="py-3 px-4">Ref</th>
                    <th className="py-3 px-4">Client</th>
                    <th className="py-3 px-4">Service</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Update</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE6]">
                  {requests.map((r) => (
                    <tr key={r.id}>
                      <td className="py-3 px-4 font-mono text-xs">{r.referenceCode}</td>
                      <td className="py-3 px-4 text-xs">{r.clientName || r.clientEmail}</td>
                      <td className="py-3 px-4">
                        <p className="font-medium">{r.serviceName || r.divisionName}</p>
                        <p className="text-xs text-[#667080] max-w-xs truncate">{r.description}</p>
                      </td>
                      <td className="py-3 px-4"><StatusText status={r.status} /></td>
                      <td className="py-3 px-4">
                        <select
                          value={r.status}
                          onChange={async (e) => {
                            await authFetch(`/api/admin/requests/${r.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ status: e.target.value }),
                            });
                            await loadTab('requests');
                          }}
                          className="rounded border border-[#D4CDC0] px-2 py-1 text-xs"
                        >
                          {['submitted', 'under_review', 'more_info_required', 'quotation_prepared', 'approved', 'rejected', 'cancelled'].map((st) => (
                            <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* QUOTATIONS */}
      {activeTab === 'quotations' && isAdmin && (
        <div className="space-y-6">
          <form onSubmit={handleCreateQuote} className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#0D1C33]">Create &amp; Send Quotation</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <select value={qtClientId} onChange={(e) => setQtClientId(e.target.value)} className={inputClass} required>
                <option value="">Select Client...</option>
                {clientUsers.map((u) => (
                  <option key={u.id} value={u.id}>{u.fullName || u.email} ({u.email})</option>
                ))}
              </select>
              <input value={qtTitle} onChange={(e) => setQtTitle(e.target.value)} placeholder="Proposal title *" className={inputClass} required />
              <input value={qtDuration} onChange={(e) => setQtDuration(e.target.value)} placeholder="Duration" className={inputClass} />
              <input type="number" step="0.01" value={qtFee} onChange={(e) => setQtFee(e.target.value)} placeholder="Service Fee (USD)" className={inputClass} />
              <input type="number" step="0.01" value={qtTax} onChange={(e) => setQtTax(e.target.value)} placeholder="Tax (USD)" className={inputClass} />
            </div>
            <textarea rows={2} value={qtScope} onChange={(e) => setQtScope(e.target.value)} placeholder="Project scope & deliverables..." className={inputClass} />
            <button type="submit" disabled={busy} className="px-5 py-2.5 text-sm font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] cursor-pointer">
              Issue Quotation
            </button>
          </form>

          <div className="bg-white border border-[#E5E0D6] rounded-lg divide-y divide-[#EFECE6]">
            {quotations.length === 0 ? (
              <p className="p-6 text-sm text-[#667080]">No quotations created yet.</p>
            ) : (
              quotations.map((q) => (
                <div key={q.id} className="p-5 flex flex-wrap justify-between items-center gap-4 text-sm">
                  <div>
                    <p className="font-mono text-xs text-[#667080]">{q.quoteNumber} · {q.clientEmail}</p>
                    <p className="font-semibold text-[#0D1C33]">{q.title} — {q.currency} {q.totalAmount}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusText status={q.status} />
                    {q.status === 'accepted' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          const res = await authFetch(`/api/admin/quotations/${q.id}/convert`, { method: 'POST' });
                          if (res.ok) {
                            showToast('ok', 'Converted into active Project & Contract awaiting acknowledgement.');
                            await loadTab('quotations');
                          }
                        }}
                        className="px-3 py-1.5 text-xs font-semibold rounded-md bg-[#1E4E8C] text-white cursor-pointer"
                      >
                        Convert to Project &amp; Contract
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* CONTRACTS */}
      {activeTab === 'contracts' && isAdmin && (
        <div className="space-y-6">
          <form onSubmit={handleCreateContract} className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#0D1C33]">Create Service Contract</h2>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <select value={ctrClientId} onChange={(e) => setCtrClientId(e.target.value)} className={inputClass} required>
                <option value="">Select Client...</option>
                {clientUsers.map((u) => (
                  <option key={u.id} value={u.id}>{u.fullName || u.email}</option>
                ))}
              </select>
              <input value={ctrTitle} onChange={(e) => setCtrTitle(e.target.value)} placeholder="Contract title *" className={inputClass} required />
              <input type="number" step="0.01" value={ctrValue} onChange={(e) => setCtrValue(e.target.value)} placeholder="Value (USD)" className={inputClass} />
              <input type="number" value={ctrRevisions} onChange={(e) => setCtrRevisions(e.target.value)} placeholder="Revision limit" className={inputClass} />
            </div>
            <textarea rows={2} value={ctrScope} onChange={(e) => setCtrScope(e.target.value)} placeholder="Scope of work..." className={inputClass} />
            <button type="submit" disabled={busy} className="px-5 py-2.5 text-sm font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] cursor-pointer">
              Issue Contract
            </button>
          </form>

          <div className="bg-white border border-[#E5E0D6] rounded-lg divide-y divide-[#EFECE6]">
            {contracts.length === 0 ? (
              <p className="p-6 text-sm text-[#667080]">No contracts issued yet.</p>
            ) : (
              contracts.map((c) => (
                <div key={c.id} className="p-5 flex flex-wrap justify-between items-center gap-4 text-sm">
                  <div>
                    <p className="font-mono text-xs text-[#667080]">{c.contractRef} · {c.clientEmail}</p>
                    <p className="font-semibold text-[#0D1C33]">{c.title} — {c.currency} {c.contractValue}</p>
                  </div>
                  <StatusText status={c.status} />
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* PROJECTS (Legacy fallback if ops permissions unavailable) */}
      {activeTab === 'projects' && !hasPerm('projects.view_all') && !hasPerm('projects.view_assigned') && (
        <div className="bg-white border border-[#E5E0D6] rounded-lg overflow-hidden">
          {projects.length === 0 ? (
            <p className="p-6 text-sm text-[#667080]">No projects assigned yet.</p>
          ) : (
            <div className="divide-y divide-[#EFECE6]">
              {projects.map((p) => (
                <div key={p.id} className="p-5 flex flex-wrap justify-between items-center gap-4 text-sm">
                  <div>
                    <p className="font-mono text-xs text-[#667080]">{p.projectRef} {p.clientEmail ? `· ${p.clientEmail}` : ''}</p>
                    <p className="font-semibold text-[#0D1C33]">{p.name}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      defaultValue={p.progressPct}
                      onBlur={async (e) => {
                        await authFetch(`/api/admin/projects/${p.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ progressPct: Number(e.target.value) }),
                        });
                        await loadTab('projects');
                      }}
                      className="w-20 rounded border border-[#D4CDC0] px-2 py-1 text-xs tabular-nums"
                      aria-label="Progress percentage"
                    />
                    <select
                      value={p.status}
                      onChange={async (e) => {
                        await authFetch(`/api/admin/projects/${p.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ status: e.target.value }),
                        });
                        await loadTab('projects');
                      }}
                      className="rounded border border-[#D4CDC0] px-2 py-1 text-xs"
                    >
                      {['awaiting_start', 'planning', 'in_progress', 'awaiting_feedback', 'revision_required', 'on_hold', 'final_review', 'completed', 'cancelled'].map((st) => (
                        <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>
                      ))}
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* REVISIONS */}
      {activeTab === 'revisions' && (
        <div className="bg-white border border-[#E5E0D6] rounded-lg divide-y divide-[#EFECE6]">
          {revisions.length === 0 ? (
            <p className="p-6 text-sm text-[#667080]">No revision requests found.</p>
          ) : (
            revisions.map((r) => (
              <div key={r.id} className="p-5 flex flex-wrap justify-between items-center gap-4 text-sm">
                <div>
                  <p className="font-semibold text-[#0D1C33]">{r.deliverableRef} ({r.projectRef})</p>
                  <p className="text-xs text-[#435061]">{r.description}</p>
                </div>
                <select
                  value={r.status}
                  onChange={async (e) => {
                    await authFetch(`/api/admin/revisions/${r.id}`, {
                      method: 'PATCH',
                      body: JSON.stringify({ status: e.target.value }),
                    });
                    await loadTab('revisions');
                  }}
                  className="rounded border border-[#D4CDC0] px-2 py-1 text-xs"
                >
                  {['submitted', 'under_review', 'accepted', 'in_progress', 'completed', 'rejected', 'clarification_required'].map((st) => (
                    <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>
                  ))}
                </select>
              </div>
            ))
          )}
        </div>
      )}

      {/* INVOICES & PAYMENT RECONCILIATION */}
      {activeTab === 'invoices' && canViewBilling && (
        <div className="space-y-8">
          {canManageInvoices && (
            <form onSubmit={handleCreateInvoice} className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-[#0D1C33]">Issue Client Invoice</h2>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                <select value={invClientId} onChange={(e) => setInvClientId(e.target.value)} className={inputClass} required>
                  <option value="">Select Client...</option>
                  {billingClients.map((u) => (
                    <option key={u.id} value={u.id}>{u.fullName || u.email}</option>
                  ))}
                </select>
                <input value={invDesc} onChange={(e) => setInvDesc(e.target.value)} placeholder="Description *" className={`${inputClass} sm:col-span-2`} required />
                <input type="number" step="0.01" value={invSubtotal} onChange={(e) => setInvSubtotal(e.target.value)} placeholder="Subtotal" className={inputClass} />
                <input type="date" value={invDue} onChange={(e) => setInvDue(e.target.value)} className={inputClass} />
              </div>
              <button type="submit" disabled={busy} className="px-5 py-2.5 text-sm font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] cursor-pointer">
                Issue Invoice
              </button>
            </form>
          )}

          <div className="bg-white border border-[#E5E0D6] rounded-lg divide-y divide-[#EFECE6]">
            <div className="p-4 bg-[#FAF9F6] font-display text-sm font-bold text-[#0D1C33]">Payment Reconciliation Queue</div>
            {payments.length === 0 ? (
              <p className="p-6 text-sm text-[#667080]">No client payment references submitted yet.</p>
            ) : (
              payments.map((pay) => (
                <div key={pay.id} className="p-4 flex flex-wrap justify-between items-center gap-4 text-sm">
                  <div>
                    <p className="font-mono text-xs">{pay.invoiceNumber} · Ref: {pay.externalReference} · {pay.method}</p>
                    <p className="font-semibold text-[#0D1C33]">{pay.clientEmail} — {pay.currency} {pay.amount}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusText status={pay.status} />
                    {canReconcilePayments && pay.status === 'pending_verification' && (
                      <>
                        <button
                          type="button"
                          onClick={async () => {
                            await authFetch(`/api/admin/payments/${pay.id}/reconcile`, {
                              method: 'POST',
                              body: JSON.stringify({ decision: 'verify' }),
                            });
                            showToast('ok', 'Payment verified and invoice balance recalculated.');
                            await loadTab('invoices');
                          }}
                          className="px-3 py-1 text-xs font-semibold rounded bg-emerald-700 text-white cursor-pointer"
                        >
                          Verify
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await authFetch(`/api/admin/payments/${pay.id}/reconcile`, {
                              method: 'POST',
                              body: JSON.stringify({ decision: 'reject' }),
                            });
                            await loadTab('invoices');
                          }}
                          className="px-3 py-1 text-xs font-semibold rounded border border-red-300 text-red-700 cursor-pointer"
                        >
                          Reject
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="bg-white border border-[#E5E0D6] rounded-lg divide-y divide-[#EFECE6]">
            <div className="p-4 bg-[#FAF9F6] font-display text-sm font-bold text-[#0D1C33]">Issued Invoices</div>
            {invoices.length === 0 ? (
              <p className="p-6 text-sm text-[#667080]">No invoices issued yet.</p>
            ) : (
              invoices.map((inv) => (
                <div key={inv.id} className="p-4 flex justify-between items-center text-sm">
                  <div>
                    <p className="font-mono text-xs text-[#667080]">{inv.invoiceNumber} · {inv.clientEmail}</p>
                    <p className="font-semibold">{inv.serviceDescription}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold tabular-nums">{inv.currency} {inv.paidAmount} / {inv.totalAmount}</p>
                    <StatusText status={inv.status} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* SUBSCRIPTIONS */}
      {activeTab === 'subscriptions' && isAdmin && (
        <div className="bg-white border border-[#E5E0D6] rounded-lg divide-y divide-[#EFECE6]">
          {subscriptions.length === 0 ? (
            <p className="p-6 text-sm text-[#667080]">No package subscription requests yet.</p>
          ) : (
            subscriptions.map((s) => (
              <div key={s.id} className="p-4 flex justify-between items-center gap-4 text-sm">
                <div>
                  <p className="font-semibold text-[#0D1C33]">{s.packageName}</p>
                  <p className="text-xs text-[#667080]">{s.clientEmail} · {s.billingCycle}</p>
                </div>
                <select
                  value={s.status}
                  onChange={async (e) => {
                    await authFetch(`/api/admin/subscriptions/${s.id}`, {
                      method: 'PATCH',
                      body: JSON.stringify({ status: e.target.value }),
                    });
                    await loadTab('subscriptions');
                  }}
                  className="rounded border border-[#D4CDC0] px-2 py-1 text-xs"
                >
                  {['requested', 'active', 'paused', 'cancelled'].map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>
            ))
          )}
        </div>
      )}

      {/* MESSAGES */}
      {activeTab === 'messages' && <PortalMessagingPanel allowCreate={false} />}

      {/* USERS / RBAC */}
      {activeTab === 'users' && isAdmin && (
        <div className="bg-white border border-[#E5E0D6] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#FAF9F6] border-b border-[#E5E0D6] text-xs font-semibold text-[#435061]">
                <tr>
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Company</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE6]">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#0D1C33]">{u.fullName || '—'}</p>
                      <p className="text-xs text-[#667080]">{u.email}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#435061]">{u.companyName || 'Individual'}</td>
                    <td className="py-3 px-4">
                      <select
                        value={u.role}
                        onChange={async (e) => {
                          await authFetch(`/api/admin/users/${u.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ role: e.target.value }),
                          });
                          await loadTab('users');
                        }}
                        className="rounded border border-[#D4CDC0] px-2 py-1 text-xs"
                      >
                        <option value="client">client</option>
                        <option value="staff">staff</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={async () => {
                          await authFetch(`/api/admin/users/${u.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ isActive: !u.isActive }),
                          });
                          await loadTab('users');
                        }}
                        className="text-xs font-semibold text-[#1E4E8C] cursor-pointer"
                      >
                        {u.isActive ? 'Active (Deactivate)' : 'Suspended (Activate)'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* AUDIT LOGS */}
      {activeTab === 'audit' && isAdmin && (
        <div className="bg-white border border-[#E5E0D6] rounded-lg divide-y divide-[#EFECE6] text-sm">
          {auditLogs.length === 0 ? (
            <p className="p-6 text-[#667080]">No audit logs recorded yet.</p>
          ) : (
            auditLogs.map((log) => (
              <div key={log.id} className="p-4 flex flex-wrap justify-between gap-4">
                <div>
                  <span className="font-mono text-xs text-[#1E4E8C] mr-2">{log.action}</span>
                  <span className="text-[#364354]">{log.entityType} #{log.entityId}</span>
                  <p className="text-xs text-[#667080] mt-0.5">{log.actorEmail}</p>
                </div>
                <span className="text-xs text-slate-400 tabular-nums">{new Date(log.createdAt).toLocaleString()}</span>
              </div>
            ))
          )}
        </div>
      )}

      {/* SETTINGS */}
      {activeTab === 'settings' && isAdmin && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await authFetch('/api/admin/settings/billing', {
              method: 'PUT',
              body: JSON.stringify({ mpesaPaybill, bankInstructions }),
            });
            showToast('ok', 'Billing settings saved.');
          }}
          className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-4 max-w-2xl"
        >
          <h2 className="font-display text-lg font-bold text-[#0D1C33]">Billing &amp; Payment Configuration</h2>
          <p className="text-xs text-[#667080]">
            Configure instructions displayed on invoices. Live M-Pesa Daraja STK Push, Stripe, and e-signature webhooks require external API secrets configured in environment variables.
          </p>
          <input value={mpesaPaybill} onChange={(e) => setMpesaPaybill(e.target.value)} placeholder="M-Pesa Paybill / Till Placeholder" className={inputClass} />
          <textarea rows={3} value={bankInstructions} onChange={(e) => setBankInstructions(e.target.value)} placeholder="Bank transfer instructions" className={inputClass} />
          <button type="submit" className="px-5 py-2.5 text-sm font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] cursor-pointer">
            Save Settings
          </button>
        </form>
      )}
    </PortalLayout>
  );
}
