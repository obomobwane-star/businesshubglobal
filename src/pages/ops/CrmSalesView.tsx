import { Download, Plus } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { StatusText } from '../../components/StatusText';
import { authFetch } from '../../lib/firebase';
import { downloadOpsCsv } from '../../lib/opsExport';

const LEAD_LABELS: Record<string, string> = {
  new_lead: 'New Lead',
  contacted: 'Contacted',
  consultation_scheduled: 'Consultation',
  qualified: 'Qualified',
  proposal_sent: 'Proposal Sent',
  negotiation: 'Negotiation',
  won: 'Won',
  lost: 'Lost',
  follow_up_required: 'Follow-Up',
};

interface Props {
  onToast: (kind: 'ok' | 'err', msg: string) => void;
  canManageCrm: boolean;
  canManageSales: boolean;
}

export function CrmSalesView({ onToast, canManageCrm, canManageSales }: Props) {
  const [subTab, setSubTab] = useState<'leads' | 'opportunities'>('leads');
  const [leads, setLeads] = useState<any[]>([]);
  const [statuses, setStatuses] = useState<string[]>(Object.keys(LEAD_LABELS));
  const [opps, setOpps] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);

  // Lead form
  const [contactName, setContactName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [serviceInterest, setServiceInterest] = useState('');
  const [estimatedValue, setEstimatedValue] = useState('1200');
  const [nextFollowUpDate, setNextFollowUpDate] = useState('');
  const [segment, setSegment] = useState('sme');

  // Opp form
  const [oppClientId, setOppClientId] = useState('');
  const [oppType, setOppType] = useState('cross_sell');
  const [oppTitle, setOppTitle] = useState('');
  const [oppServices, setOppServices] = useState('Social Media Management, SEO, Paid Ads');
  const [oppValue, setOppValue] = useState('1500');
  const [oppClose, setOppClose] = useState('');

  const inputCls = 'w-full rounded-md border border-[#D4CDC0] bg-white px-3 py-2 text-sm focus:border-[#1E4E8C] focus:outline-none';

  const load = useCallback(async () => {
    const [lRes, oRes, cRes] = await Promise.all([
      authFetch('/api/ops/crm/leads'),
      authFetch('/api/ops/crm/opportunities'),
      authFetch('/api/ops/clients-list'),
    ]);
    if (lRes.ok) {
      const lj = await lRes.json();
      setLeads(lj.leads ?? []);
      if (Array.isArray(lj.statuses)) setStatuses(lj.statuses);
    }
    if (oRes.ok) setOpps((await oRes.json()).opportunities ?? []);
    if (cRes.ok) setClients((await cRes.json()).clients ?? []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreateLead(e: FormEvent) {
    e.preventDefault();
    const res = await authFetch('/api/ops/crm/leads', {
      method: 'POST',
      body: JSON.stringify({
        contactName,
        companyName,
        email,
        phone,
        serviceInterest,
        estimatedValue,
        nextFollowUpDate,
        segment,
      }),
    });
    const j = await res.json();
    if (!res.ok) {
      onToast('err', j.error || 'Could not save lead.');
      return;
    }
    setContactName('');
    setCompanyName('');
    setEmail('');
    setPhone('');
    onToast('ok', `Lead ${j.lead.leadRef} added.`);
    await load();
  }

  async function handleCreateOpp(e: FormEvent) {
    e.preventDefault();
    const res = await authFetch('/api/ops/crm/opportunities', {
      method: 'POST',
      body: JSON.stringify({
        clientId: oppClientId ? Number(oppClientId) : undefined,
        opportunityType: oppType,
        title: oppTitle,
        recommendedServices: oppServices.split(',').map((s) => s.trim()).filter(Boolean),
        estimatedValue: oppValue,
        expectedCloseDate: oppClose,
      }),
    });
    const j = await res.json();
    if (!res.ok) {
      onToast('err', j.error || 'Could not save opportunity.');
      return;
    }
    setOppTitle('');
    onToast('ok', `Opportunity ${j.opportunity.oppRef} created.`);
    await load();
  }

  const pipelineChart = statuses.map((s) => ({
    stage: LEAD_LABELS[s] ?? s,
    count: leads.filter((l) => l.status === s).length,
    value: Number(
      leads
        .filter((l) => l.status === s)
        .reduce((acc, l) => acc + (Number.parseFloat(l.estimatedValue) || 0), 0)
        .toFixed(0)
    ),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E0D6] pb-3">
        <div className="flex gap-2">
          <button type="button" onClick={() => setSubTab('leads')} className={`px-4 py-2 text-xs font-semibold rounded-md cursor-pointer ${subTab === 'leads' ? 'bg-[#0D1C33] text-white' : 'bg-white border border-[#E5E0D6]'}`}>
            Leads Pipeline ({leads.length})
          </button>
          <button type="button" onClick={() => setSubTab('opportunities')} className={`px-4 py-2 text-xs font-semibold rounded-md cursor-pointer ${subTab === 'opportunities' ? 'bg-[#0D1C33] text-white' : 'bg-white border border-[#E5E0D6]'}`}>
            Renewals &amp; Upsells ({opps.length})
          </button>
        </div>
        <button
          type="button"
          onClick={async () => {
            try {
              await downloadOpsCsv('leads');
              onToast('ok', 'Leads CSV exported.');
            } catch (err) {
              onToast('err', err instanceof Error ? err.message : 'Export failed.');
            }
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border border-[#D4CDC0] bg-white cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      {subTab === 'leads' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E5E0D6] rounded-lg p-5">
            <h3 className="font-display text-sm font-bold text-[#0D1C33] mb-3">Sales Pipeline Visualization</h3>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={pipelineChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="stage" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Leads" fill="#1E4E8C" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {canManageCrm && (
            <form onSubmit={handleCreateLead} className="bg-white border border-[#E5E0D6] rounded-lg p-5 space-y-4">
              <h3 className="font-display text-base font-bold text-[#0D1C33]">Capture New Lead</h3>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input value={contactName} onChange={(e) => setContactName(e.target.value)} placeholder="Contact name *" className={inputCls} required />
                <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Company" className={inputCls} />
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email *" className={inputCls} required />
                <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" className={inputCls} />
                <input value={serviceInterest} onChange={(e) => setServiceInterest(e.target.value)} placeholder="Service interest" className={inputCls} />
                <input type="number" step="0.01" value={estimatedValue} onChange={(e) => setEstimatedValue(e.target.value)} placeholder="Est. value ($)" className={inputCls} />
                <select value={segment} onChange={(e) => setSegment(e.target.value)} className={inputCls}>
                  {['startup', 'sme', 'institutional', 'enterprise', 'individual'].map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <input type="date" value={nextFollowUpDate} onChange={(e) => setNextFollowUpDate(e.target.value)} className={inputCls} />
              </div>
              <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] cursor-pointer">
                <Plus className="w-3.5 h-3.5" />
                Save Lead
              </button>
            </form>
          )}

          <div className="bg-white border border-[#E5E0D6] rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#FAF9F6] border-b border-[#E5E0D6] text-xs font-semibold text-[#435061]">
                  <tr>
                    <th className="py-3 px-4">Lead</th>
                    <th className="py-3 px-4">Interest</th>
                    <th className="py-3 px-4">Est. Value</th>
                    <th className="py-3 px-4">Follow-Up</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE6]">
                  {leads.length === 0 ? (
                    <tr><td colSpan={5} className="p-6 text-[#667080]">No CRM leads yet.</td></tr>
                  ) : leads.map((l) => (
                    <tr key={l.id}>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#0D1C33]">{l.contactName} {l.companyName ? `(${l.companyName})` : ''}</p>
                        <p className="text-xs text-[#667080]">{l.leadRef} · {l.email}</p>
                      </td>
                      <td className="py-3 px-4 text-xs">{l.serviceInterest || '—'}</td>
                      <td className="py-3 px-4 font-medium tabular-nums">${l.estimatedValue}</td>
                      <td className="py-3 px-4 text-xs tabular-nums">{l.nextFollowUpDate || '—'}</td>
                      <td className="py-3 px-4">
                        {canManageCrm ? (
                          <select
                            value={l.status}
                            onChange={async (e) => {
                              await authFetch(`/api/ops/crm/leads/${l.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({ status: e.target.value }),
                              });
                              await load();
                            }}
                            className="rounded border border-[#D4CDC0] px-2 py-1 text-xs"
                          >
                            {statuses.map((st) => <option key={st} value={st}>{LEAD_LABELS[st] ?? st}</option>)}
                          </select>
                        ) : <StatusText status={l.status} />}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subTab === 'opportunities' && (
        <div className="space-y-6">
          {canManageSales && (
            <form onSubmit={handleCreateOpp} className="bg-white border border-[#E5E0D6] rounded-lg p-5 space-y-4">
              <h3 className="font-display text-base font-bold text-[#0D1C33]">Create Renewal / Upsell / Cross-Sell Opportunity</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select value={oppClientId} onChange={(e) => setOppClientId(e.target.value)} className={inputCls}>
                  <option value="">Existing Client (optional)</option>
                  {clients.map((c) => <option key={c.id} value={c.id}>{c.fullName || c.email}</option>)}
                </select>
                <select value={oppType} onChange={(e) => setOppType(e.target.value)} className={inputCls}>
                  <option value="renewal">Contract Renewal</option>
                  <option value="extension">Contract Extension</option>
                  <option value="upsell">Upsell</option>
                  <option value="cross_sell">Cross-Sell</option>
                  <option value="new_business">New Business</option>
                </select>
                <input value={oppTitle} onChange={(e) => setOppTitle(e.target.value)} placeholder="Opportunity title *" className={inputCls} required />
                <input value={oppServices} onChange={(e) => setOppServices(e.target.value)} placeholder="Recommended services (comma separated)" className={`${inputCls} sm:col-span-2`} />
                <input type="number" step="0.01" value={oppValue} onChange={(e) => setOppValue(e.target.value)} placeholder="Est. value ($)" className={inputCls} />
                <input type="date" value={oppClose} onChange={(e) => setOppClose(e.target.value)} className={inputCls} />
              </div>
              <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] cursor-pointer">
                Save Opportunity
              </button>
            </form>
          )}

          <div className="bg-white border border-[#E5E0D6] rounded-lg divide-y divide-[#EFECE6] text-sm">
            {opps.length === 0 ? (
              <p className="p-6 text-[#667080]">No sales opportunities yet. Run Automation Checks to auto-detect expiring contracts.</p>
            ) : opps.map((o) => (
              <div key={o.id} className="p-4 flex flex-wrap justify-between items-center gap-4">
                <div>
                  <p className="font-mono text-xs text-[#667080]">{o.oppRef} · {o.opportunityType.replace(/_/g, ' ')} {o.clientEmail ? `· ${o.clientEmail}` : ''}</p>
                  <p className="font-semibold text-[#0D1C33]">{o.title} — ${o.estimatedValue}</p>
                  {o.recommendedServices?.length > 0 && (
                    <p className="text-xs text-[#667080] mt-0.5">Recommended: {o.recommendedServices.join(', ')}</p>
                  )}
                </div>
                {canManageSales ? (
                  <select
                    value={o.stage}
                    onChange={async (e) => {
                      await authFetch(`/api/ops/crm/opportunities/${o.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ stage: e.target.value }),
                      });
                      await load();
                    }}
                    className="rounded border border-[#D4CDC0] px-2 py-1 text-xs"
                  >
                    {['identified', 'proposal_sent', 'negotiation', 'won', 'lost'].map((st) => (
                      <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>
                    ))}
                  </select>
                ) : <StatusText status={o.stage} />}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
