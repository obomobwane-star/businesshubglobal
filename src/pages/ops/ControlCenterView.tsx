import { Download, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { authFetch } from '../../lib/firebase';
import { downloadOpsCsv } from '../../lib/opsExport';
import { downloadPrintableDocument } from '../../lib/pdfExport';

interface ControlCenterViewProps {
  onToast: (kind: 'ok' | 'err', msg: string) => void;
}

export function ControlCenterView({ onToast }: ControlCenterViewProps) {
  const [days, setDays] = useState(90);
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch(`/api/ops/control-center?days=${days}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load Master Control Center.');
      setData(json);
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : 'Load failed.');
    } finally {
      setLoading(false);
    }
  }, [days, onToast]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleBootstrap() {
    try {
      const res = await authFetch('/api/ops/bootstrap', { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Initialization failed.');
      onToast(
        'ok',
        `Ready: ${json.departmentsSeeded} department(s), ${json.rulesSeeded} automation rule(s), ${json.channelsSeeded} channel(s) initialized.`
      );
      await load();
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : 'Bootstrap failed.');
    }
  }

  function handleExportExecutiveSummary() {
    if (!data) return;
    const k = data.kpis;
    downloadPrintableDocument({
      fileName: `businesshub-executive-summary-${new Date().toISOString().slice(0, 10)}`,
      docType: 'Executive Control Center Summary',
      reference: `EXEC-${days}D`,
      title: 'BusinessHub Global — Agency Operations Report',
      subtitle: `Computed from live PostgreSQL records (${days}-day activity window).`,
      fields: [
        { label: 'Total Clients', value: String(k.totalClients) },
        { label: 'New Clients (Month)', value: String(k.newClientsThisMonth) },
        { label: 'Active Contracts', value: String(k.activeContracts) },
        { label: 'Pending Renewals (30d)', value: String(k.pendingRenewals) },
        { label: 'Active Projects', value: String(k.activeProjects) },
        { label: 'Overdue Projects', value: String(k.overdueProjects) },
        { label: 'Client Retention Rate', value: `${k.retentionRatePct}%` },
        { label: 'Total Project Value', value: `$${k.totalProjectValue.toLocaleString()}` },
      ],
      sections: [
        {
          heading: 'Financial Snapshot',
          content: data.canViewFinance
            ? `Company Revenue Received: $${k.revenueReceived}\nOperating Expenses: $${k.operatingExpenses}\nEstimated Gross Profit: $${k.estimatedProfit}\nOutstanding Invoices: $${k.outstandingInvoices}\nMonthly Recurring Revenue (MRR): $${k.monthlyRecurringRevenue}\nClient Ad Spend / Pass-Through Funds (Excluded from Company Revenue): $${k.adSpendPassThrough}`
            : 'Financial figures restricted for current role.',
        },
        {
          heading: 'Data Integrity Notice',
          content:
            'Every figure in this report is computed directly from verified PostgreSQL records. No mock or fabricated metrics are included.',
        },
      ],
    });
  }

  if (loading && !data) {
    return <p className="text-sm text-[#667080]">Loading agency command center metrics...</p>;
  }

  if (!data) {
    return <p className="text-sm text-[#667080]">Master Control Center data is unavailable for your role.</p>;
  }

  const k = data.kpis;
  const activity = (data.recentActivity ?? []).filter((a: any) =>
    search
      ? `${a.action} ${a.actorEmail} ${a.entityType}`.toLowerCase().includes(search.toLowerCase())
      : true
  );

  const kpiCards = [
    { label: 'Registered Clients', value: k.totalClients, sub: `${k.newClientsThisMonth} new this month` },
    { label: 'Active Contracts', value: k.activeContracts, sub: `${k.pendingRenewals} renewing in 30d` },
    { label: 'Active Projects', value: k.activeProjects, sub: `${k.approachingDeadlines} due in 7d · ${k.overdueProjects} overdue` },
    { label: 'Pending Pipeline', value: k.pendingRequests + k.pendingQuotations, sub: `${k.pendingRequests} requests · ${k.pendingQuotations} quotes` },
    { label: 'Client Retention', value: `${k.retentionRatePct}%`, sub: 'Repeat or active contract' },
    { label: 'Open Support Tickets', value: k.openSupportTickets, sub: 'Unresolved client tickets' },
    { label: 'Total Project Value', value: `$${Number(k.totalProjectValue).toLocaleString()}`, sub: 'Combined project budgets' },
    ...(data.canViewFinance
      ? [
          { label: 'Revenue Received', value: `$${Number(k.revenueReceived).toLocaleString()}`, sub: 'Verified company revenue' },
          { label: 'Outstanding Invoices', value: `$${Number(k.outstandingInvoices).toLocaleString()}`, sub: 'Open receivables' },
          { label: 'Monthly Recurring Rev', value: `$${Number(k.monthlyRecurringRevenue).toLocaleString()}`, sub: 'Active subscriptions' },
          { label: 'Operating Expenses', value: `$${Number(k.operatingExpenses).toLocaleString()}`, sub: 'Excl. pass-through funds' },
          { label: 'Estimated Profit', value: `$${Number(k.estimatedProfit).toLocaleString()}`, sub: `Ad/pass-through: $${Number(k.adSpendPassThrough).toLocaleString()}` },
        ]
      : []),
  ];

  return (
    <div className="space-y-8">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-[#E5E0D6] rounded-lg p-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="rounded-md border border-[#D4CDC0] bg-white px-3 py-2 text-xs font-medium text-[#364354]"
            aria-label="Date window filter"
          >
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
            <option value={180}>Last 180 days</option>
            <option value={365}>Last 12 months</option>
          </select>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter recent activity..."
            className="rounded-md border border-[#D4CDC0] bg-white px-3 py-2 text-xs text-[#1E2B3D] w-52"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleBootstrap}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md border border-[#D4CDC0] bg-white text-[#0D1C33] hover:bg-[#FAF9F6] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Init Depts &amp; Rules
          </button>
          <button
            type="button"
            onClick={async () => {
              try {
                await downloadOpsCsv('projects');
                onToast('ok', 'Projects CSV exported.');
              } catch (err) {
                onToast('err', err instanceof Error ? err.message : 'Export failed.');
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md border border-[#D4CDC0] bg-white text-[#0D1C33] hover:bg-[#FAF9F6] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Projects CSV
          </button>
          <button
            type="button"
            onClick={handleExportExecutiveSummary}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Executive PDF/HTML
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
        {kpiCards.map((card) => (
          <div key={card.label} className="bg-white border border-[#E5E0D6] rounded-lg p-5">
            <p className="text-xs font-medium text-[#667080]">{card.label}</p>
            <p className="font-display text-2xl font-bold text-[#0D1C33] tabular-nums mt-1.5">
              {card.value}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">{card.sub}</p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E5E0D6] rounded-lg p-6">
          <h3 className="font-display text-base font-bold text-[#0D1C33] mb-1">
            {data.canViewFinance ? 'Monthly Revenue vs Expenses' : 'Monthly Client Acquisition'}
          </h3>
          <p className="text-xs text-[#667080] mb-4">
            Calculated directly from verified PostgreSQL records (6-month window).
          </p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {data.canViewFinance ? (
                <BarChart data={data.charts.monthlyFinancials}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="revenue" name="Revenue ($)" fill="#0D1C33" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="expenses" name="Expenses ($)" fill="#B89352" radius={[3, 3, 0, 0]} />
                </BarChart>
              ) : (
                <LineChart data={data.charts.monthlyFinancials}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="newClients" name="New Clients" stroke="#1E4E8C" strokeWidth={2} />
                </LineChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-[#E5E0D6] rounded-lg p-6">
          <h3 className="font-display text-base font-bold text-[#0D1C33] mb-1">
            Projects by Status
          </h3>
          <p className="text-xs text-[#667080] mb-4">Live operational distribution across active engagements.</p>
          <div className="h-64 w-full">
            {data.charts.projectsByStatus.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                No projects recorded yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.charts.projectsByStatus}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Projects" fill="#1E4E8C" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="bg-white border border-[#E5E0D6] rounded-lg p-6">
          <h3 className="font-display text-base font-bold text-[#0D1C33] mb-1">
            Service Division Demand
          </h3>
          <p className="text-xs text-[#667080] mb-4">Active and historical projects by department.</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.charts.departmentPerformance} layout="vertical" margin={{ left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="code" width={36} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="projectCount" name="Projects" fill="#0D1C33" radius={[0, 3, 3, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-[#E5E0D6] rounded-lg p-6">
          <h3 className="font-display text-base font-bold text-[#0D1C33] mb-1">
            Team Workload Overview
          </h3>
          <p className="text-xs text-[#667080] mb-4">Open, completed, and overdue tasks per team member.</p>
          <div className="h-64 w-full">
            {data.charts.staffWorkload.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                Invite staff members to track workload distribution.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.charts.staffWorkload}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="openTasks" name="Open" fill="#1E4E8C" />
                  <Bar dataKey="completedTasks" name="Completed" fill="#0f766e" />
                  <Bar dataKey="overdueTasks" name="Overdue" fill="#b91c1c" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Recent Company Activity */}
      <div className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-3">
        <h3 className="font-display text-base font-bold text-[#0D1C33]">Recent Company Activity</h3>
        {activity.length === 0 ? (
          <p className="text-sm text-[#667080]">No matching audit activity in this date range.</p>
        ) : (
          <div className="divide-y divide-[#EFECE6] text-sm">
            {activity.map((log: any) => (
              <div key={log.id} className="py-2.5 flex flex-wrap justify-between gap-2">
                <div>
                  <span className="font-mono text-xs text-[#1E4E8C] mr-2">{log.action}</span>
                  <span className="text-[#364354]">{log.entityType} {log.entityId ? `#${log.entityId}` : ''}</span>
                  <span className="text-xs text-slate-400 ml-2">{log.actorEmail}</span>
                </div>
                <span className="text-xs text-slate-400 tabular-nums">
                  {new Date(log.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
