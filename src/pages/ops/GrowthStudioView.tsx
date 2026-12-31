import { ShieldAlert } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { StatusText } from '../../components/StatusText';
import { authFetch } from '../../lib/firebase';

type SubSection = 'campaigns' | 'social' | 'creative' | 'documents' | 'applications';

interface Props {
  onToast: (kind: 'ok' | 'err', msg: string) => void;
  defaultSection?: SubSection;
  allowedSections: SubSection[];
}

export function GrowthStudioView({ onToast, defaultSection, allowedSections }: Props) {
  const [section, setSection] = useState<SubSection>(defaultSection && allowedSections.includes(defaultSection) ? defaultSection : allowedSections[0] ?? 'campaigns');
  const [clients, setClients] = useState<any[]>([]);
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [socialAccounts, setSocialAccounts] = useState<any[]>([]);
  const [socialPosts, setSocialPosts] = useState<any[]>([]);
  const [creatives, setCreatives] = useState<any[]>([]);
  const [docOrders, setDocOrders] = useState<any[]>([]);
  const [appRecords, setAppRecords] = useState<any[]>([]);

  // Campaign form
  const [cmpClientId, setCmpClientId] = useState('');
  const [cmpName, setCmpName] = useState('');
  const [cmpPlatform, setCmpPlatform] = useState('facebook');
  const [cmpAdBudget, setCmpAdBudget] = useState('500');
  const [cmpFee, setCmpFee] = useState('250');

  // Social form
  const [socClientId, setSocClientId] = useState('');
  const [socPlatform, setSocPlatform] = useState('instagram');
  const [socHandle, setSocHandle] = useState('');
  const [postTitle, setPostTitle] = useState('');
  const [postDate, setPostDate] = useState('');
  const [postCaption, setPostCaption] = useState('');

  // Creative form
  const [crClientId, setCrClientId] = useState('');
  const [crType, setCrType] = useState('branding');
  const [crTitle, setCrTitle] = useState('');
  const [crUrl, setCrUrl] = useState('');

  // Docs form
  const [docClientId, setDocClientId] = useState('');
  const [docType, setDocType] = useState('editing');
  const [docTitle, setDocTitle] = useState('');
  const [docDue, setDocDue] = useState('');

  // Application assist form
  const [appClientId, setAppClientId] = useState('');
  const [appType, setAppType] = useState('job_application');
  const [appPortal, setAppPortal] = useState('');
  const [appTitle, setAppTitle] = useState('');
  const [appDeadline, setAppDeadline] = useState('');

  const inputCls = 'w-full rounded-md border border-[#D4CDC0] bg-white px-3 py-2 text-sm focus:border-[#1E4E8C] focus:outline-none';

  const load = useCallback(async () => {
    const cRes = await authFetch('/api/ops/clients-list');
    if (cRes.ok) setClients((await cRes.json()).clients ?? []);

    if (section === 'campaigns') {
      const r = await authFetch('/api/ops/campaigns');
      if (r.ok) setCampaigns((await r.json()).campaigns ?? []);
    } else if (section === 'social') {
      const r = await authFetch('/api/ops/social');
      if (r.ok) {
        const j = await r.json();
        setSocialAccounts(j.accounts ?? []);
        setSocialPosts(j.posts ?? []);
      }
    } else if (section === 'creative') {
      const r = await authFetch('/api/ops/creative');
      if (r.ok) setCreatives((await r.json()).items ?? []);
    } else if (section === 'documents') {
      const r = await authFetch('/api/ops/documents');
      if (r.ok) setDocOrders((await r.json()).orders ?? []);
    } else if (section === 'applications') {
      const r = await authFetch('/api/ops/applications');
      if (r.ok) setAppRecords((await r.json()).records ?? []);
    }
  }, [section]);

  useEffect(() => {
    void load();
  }, [load]);

  const labels: Record<SubSection, string> = {
    campaigns: 'Ad Campaigns',
    social: 'Social Media',
    creative: 'Creative Studio',
    documents: 'Document Ops',
    applications: 'Application Assist',
  };

  async function submitSimple(url: string, body: Record<string, unknown>, onOk: () => void, e: FormEvent) {
    e.preventDefault();
    const res = await authFetch(url, { method: 'POST', body: JSON.stringify(body) });
    const data = await res.json();
    if (!res.ok) {
      onToast('err', data.error || 'Action failed.');
      return;
    }
    onOk();
    await load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 border-b border-[#E5E0D6] pb-3">
        {allowedSections.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSection(s)}
            className={`px-4 py-2 text-xs font-semibold rounded-md cursor-pointer ${section === s ? 'bg-[#0D1C33] text-white' : 'bg-white border border-[#E5E0D6]'}`}
          >
            {labels[s]}
          </button>
        ))}
      </div>

      {/* AD CAMPAIGNS */}
      {section === 'campaigns' && (
        <div className="space-y-6">
          <div className="flex items-start gap-2.5 p-3.5 rounded-md border border-amber-200 bg-amber-50 text-xs text-amber-900">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <p>
              Client advertising budgets are tracked separately from BusinessHub management fees. Live ad APIs are not yet connected — record verified metrics manually only, and campaigns cannot move to Active until client approval and authorized account access are confirmed.
            </p>
          </div>
          <form
            onSubmit={(e) =>
              void submitSimple(
                '/api/ops/campaigns',
                { clientId: Number(cmpClientId), name: cmpName, platform: cmpPlatform, adBudget: cmpAdBudget, managementFee: cmpFee },
                () => {
                  setCmpName('');
                  onToast('ok', 'Campaign plan created.');
                },
                e
              )
            }
            className="bg-white border border-[#E5E0D6] rounded-lg p-5 grid grid-cols-1 sm:grid-cols-6 gap-3"
          >
            <select value={cmpClientId} onChange={(e) => setCmpClientId(e.target.value)} className={inputCls} required>
              <option value="">Client *</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.fullName || c.email}</option>)}
            </select>
            <input value={cmpName} onChange={(e) => setCmpName(e.target.value)} placeholder="Campaign name *" className={`${inputCls} sm:col-span-2`} required />
            <select value={cmpPlatform} onChange={(e) => setCmpPlatform(e.target.value)} className={inputCls}>
              {['facebook', 'instagram', 'tiktok', 'google_ads', 'youtube_ads'].map((p) => <option key={p} value={p}>{p.replace(/_/g, ' ')}</option>)}
            </select>
            <input type="number" step="0.01" value={cmpAdBudget} onChange={(e) => setCmpAdBudget(e.target.value)} placeholder="Client ad budget ($)" className={inputCls} />
            <input type="number" step="0.01" value={cmpFee} onChange={(e) => setCmpFee(e.target.value)} placeholder="Mgmt fee ($)" className={inputCls} />
            <button type="submit" className="sm:col-span-2 px-4 py-2 text-xs font-semibold rounded-md bg-[#0D1C33] text-white cursor-pointer">Create Campaign Plan</button>
          </form>

          <div className="bg-white border border-[#E5E0D6] rounded-lg divide-y divide-[#EFECE6] text-sm">
            {campaigns.length === 0 ? (
              <p className="p-6 text-[#667080]">No advertising campaigns logged yet.</p>
            ) : campaigns.map((c) => (
              <div key={c.id} className="p-4 flex flex-wrap justify-between items-center gap-4">
                <div>
                  <p className="font-mono text-xs text-[#667080]">{c.campaignRef} · {c.platform} · {c.clientEmail}</p>
                  <p className="font-semibold text-[#0D1C33]">{c.name}</p>
                  <p className="text-xs text-[#435061] tabular-nums">
                    Ad Budget (Client Funds): ${c.adBudget} · Mgmt Fee: ${c.managementFee}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={c.clientApproved}
                      onChange={async (e) => {
                        await authFetch(`/api/ops/campaigns/${c.id}`, { method: 'PATCH', body: JSON.stringify({ clientApproved: e.target.checked }) });
                        await load();
                      }}
                    />
                    Client Approved
                  </label>
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={c.accountAuthorized}
                      onChange={async (e) => {
                        await authFetch(`/api/ops/campaigns/${c.id}`, { method: 'PATCH', body: JSON.stringify({ accountAuthorized: e.target.checked }) });
                        await load();
                      }}
                    />
                    Authorized
                  </label>
                  <select
                    value={c.status}
                    onChange={async (e) => {
                      const res = await authFetch(`/api/ops/campaigns/${c.id}`, { method: 'PATCH', body: JSON.stringify({ status: e.target.value }) });
                      const j = await res.json();
                      if (!res.ok) onToast('err', j.error || 'Status update blocked.');
                      await load();
                    }}
                    className="rounded border border-[#D4CDC0] px-2 py-1 text-xs"
                  >
                    {['planning', 'pending_creative', 'pending_client_approval', 'ready_to_launch', 'active', 'paused', 'completed'].map((st) => (
                      <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SOCIAL MEDIA */}
      {section === 'social' && (
        <div className="space-y-6">
          <div className="p-3.5 rounded-md border border-[#E5E0D6] bg-[#FAF9F6] text-xs text-[#364354]">
            Security boundary: Never request or store client social media passwords. Track OAuth or Business Manager access status only.
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <form
              onSubmit={(e) =>
                void submitSimple(
                  '/api/ops/social/accounts',
                  { clientId: Number(socClientId), platform: socPlatform, handle: socHandle },
                  () => {
                    setSocHandle('');
                    onToast('ok', 'Social account record saved.');
                  },
                  e
                )
              }
              className="bg-white border border-[#E5E0D6] rounded-lg p-5 space-y-3"
            >
              <h3 className="font-display text-sm font-bold text-[#0D1C33]">Register Client Social Account</h3>
              <select value={socClientId} onChange={(e) => setSocClientId(e.target.value)} className={inputCls} required>
                <option value="">Client *</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.fullName || c.email}</option>)}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <select value={socPlatform} onChange={(e) => setSocPlatform(e.target.value)} className={inputCls}>
                  {['facebook', 'instagram', 'tiktok', 'linkedin', 'youtube'].map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
                <input value={socHandle} onChange={(e) => setSocHandle(e.target.value)} placeholder="@handle *" className={inputCls} required />
              </div>
              <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-md bg-[#0D1C33] text-white cursor-pointer">Save Account</button>
            </form>

            <form
              onSubmit={(e) =>
                void submitSimple(
                  '/api/ops/social/posts',
                  { clientId: Number(socClientId), platform: socPlatform, title: postTitle, scheduledFor: postDate, caption: postCaption },
                  () => {
                    setPostTitle('');
                    setPostCaption('');
                    onToast('ok', 'Content calendar item scheduled.');
                  },
                  e
                )
              }
              className="bg-white border border-[#E5E0D6] rounded-lg p-5 space-y-3"
            >
              <h3 className="font-display text-sm font-bold text-[#0D1C33]">Add Content Calendar Post</h3>
              <input value={postTitle} onChange={(e) => setPostTitle(e.target.value)} placeholder="Post title *" className={inputCls} required />
              <div className="grid grid-cols-2 gap-2">
                <input type="date" value={postDate} onChange={(e) => setPostDate(e.target.value)} className={inputCls} />
                <select value={socClientId} onChange={(e) => setSocClientId(e.target.value)} className={inputCls} required>
                  <option value="">Client *</option>
                  {clients.map((c) => <option key={c.id} value={c.id}>{c.fullName || c.email}</option>)}
                </select>
              </div>
              <input value={postCaption} onChange={(e) => setPostCaption(e.target.value)} placeholder="Caption & hashtags..." className={inputCls} />
              <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-md bg-[#1E4E8C] text-white cursor-pointer">Add to Calendar</button>
            </form>
          </div>

          <div className="bg-white border border-[#E5E0D6] rounded-lg divide-y divide-[#EFECE6] text-sm">
            <div className="p-3 bg-[#FAF9F6] font-semibold text-xs text-[#435061]">
              Accounts ({socialAccounts.length}) · Scheduled Posts ({socialPosts.length})
            </div>
            {socialPosts.length === 0 ? (
              <p className="p-5 text-[#667080]">No social posts scheduled yet.</p>
            ) : socialPosts.map((p) => (
              <div key={p.id} className="p-4 flex flex-wrap justify-between items-center gap-3">
                <div>
                  <p className="font-semibold text-[#0D1C33]">{p.title}</p>
                  <p className="text-xs text-[#667080]">{p.platform} · {p.scheduledFor || 'Unscheduled'} · {p.clientEmail}</p>
                </div>
                <select
                  value={p.publishingStatus}
                  onChange={async (e) => {
                    await authFetch(`/api/ops/social/posts/${p.id}`, { method: 'PATCH', body: JSON.stringify({ publishingStatus: e.target.value }) });
                    await load();
                  }}
                  className="rounded border border-[#D4CDC0] px-2 py-1 text-xs"
                >
                  {['planned', 'scheduled', 'published', 'cancelled'].map((st) => <option key={st} value={st}>{st}</option>)}
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CREATIVE STUDIO */}
      {section === 'creative' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) =>
              void submitSimple(
                '/api/ops/creative',
                { clientId: Number(crClientId), deliverableType: crType, title: crTitle, draftUrl: crUrl },
                () => {
                  setCrTitle('');
                  setCrUrl('');
                  onToast('ok', 'Creative deliverable logged (v1).');
                },
                e
              )
            }
            className="bg-white border border-[#E5E0D6] rounded-lg p-5 grid grid-cols-1 sm:grid-cols-5 gap-3"
          >
            <select value={crClientId} onChange={(e) => setCrClientId(e.target.value)} className={inputCls} required>
              <option value="">Client *</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.fullName || c.email}</option>)}
            </select>
            <select value={crType} onChange={(e) => setCrType(e.target.value)} className={inputCls}>
              {['branding', 'logo', 'website_design', 'social_creative', 'ad_poster', 'video_editing', 'product_photo', 'company_profile', 'presentation'].map((t) => (
                <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>
              ))}
            </select>
            <input value={crTitle} onChange={(e) => setCrTitle(e.target.value)} placeholder="Deliverable title *" className={inputCls} required />
            <input value={crUrl} onChange={(e) => setCrUrl(e.target.value)} placeholder="Draft link (optional)" className={inputCls} />
            <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-md bg-[#0D1C33] text-white cursor-pointer">Create Deliverable</button>
          </form>

          <div className="bg-white border border-[#E5E0D6] rounded-lg divide-y divide-[#EFECE6] text-sm">
            {creatives.length === 0 ? (
              <p className="p-6 text-[#667080]">No creative studio deliverables yet.</p>
            ) : creatives.map((item) => (
              <div key={item.id} className="p-4 flex flex-wrap justify-between items-center gap-3">
                <div>
                  <p className="font-mono text-xs text-[#667080]">{item.refCode} · v{item.version} · {item.deliverableType.replace(/_/g, ' ')}</p>
                  <p className="font-semibold text-[#0D1C33]">{item.title} ({item.clientEmail})</p>
                </div>
                <select
                  value={item.deliveryStatus}
                  onChange={async (e) => {
                    await authFetch(`/api/ops/creative/${item.id}`, { method: 'PATCH', body: JSON.stringify({ deliveryStatus: e.target.value }) });
                    await load();
                  }}
                  className="rounded border border-[#D4CDC0] px-2 py-1 text-xs"
                >
                  {['draft', 'review', 'final_ready', 'delivered'].map((st) => <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>)}
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* DOCUMENT OPS */}
      {section === 'documents' && (
        <div className="space-y-6">
          <div className="p-3.5 rounded-md border border-[#E5E0D6] bg-[#FAF9F6] text-xs text-[#364354]">
            Academic integrity boundary: Document services cover editing, proofreading, referencing, formatting, and research guidance strictly.
          </div>
          <form
            onSubmit={(e) =>
              void submitSimple(
                '/api/ops/documents',
                { clientId: Number(docClientId), serviceType: docType, title: docTitle, dueDate: docDue, integrityConfirmed: true },
                () => {
                  setDocTitle('');
                  onToast('ok', 'Document order created.');
                },
                e
              )
            }
            className="bg-white border border-[#E5E0D6] rounded-lg p-5 grid grid-cols-1 sm:grid-cols-5 gap-3"
          >
            <select value={docClientId} onChange={(e) => setDocClientId(e.target.value)} className={inputCls} required>
              <option value="">Client *</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.fullName || c.email}</option>)}
            </select>
            <select value={docType} onChange={(e) => setDocType(e.target.value)} className={inputCls}>
              {['editing', 'proofreading', 'referencing', 'formatting', 'research_support', 'business_report', 'cv_preparation', 'presentation'].map((t) => (
                <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>
              ))}
            </select>
            <input value={docTitle} onChange={(e) => setDocTitle(e.target.value)} placeholder="Document title *" className={inputCls} required />
            <input type="date" value={docDue} onChange={(e) => setDocDue(e.target.value)} className={inputCls} />
            <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-md bg-[#0D1C33] text-white cursor-pointer">Log Order</button>
          </form>

          <div className="bg-white border border-[#E5E0D6] rounded-lg divide-y divide-[#EFECE6] text-sm">
            {docOrders.length === 0 ? (
              <p className="p-6 text-[#667080]">No document operations logged yet.</p>
            ) : docOrders.map((o) => (
              <div key={o.id} className="p-4 flex flex-wrap justify-between items-center gap-3">
                <div>
                  <p className="font-mono text-xs text-[#667080]">{o.orderRef} · {o.serviceType.replace(/_/g, ' ')} · {o.confidentialityLevel}</p>
                  <p className="font-semibold text-[#0D1C33]">{o.title} ({o.clientEmail})</p>
                </div>
                <select
                  value={o.status}
                  onChange={async (e) => {
                    await authFetch(`/api/ops/documents/${o.id}`, { method: 'PATCH', body: JSON.stringify({ status: e.target.value }) });
                    await load();
                  }}
                  className="rounded border border-[#D4CDC0] px-2 py-1 text-xs"
                >
                  {['intake', 'assigned', 'editing', 'quality_review', 'client_revision', 'delivered', 'completed'].map((st) => <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>)}
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* APPLICATION ASSISTANCE */}
      {section === 'applications' && (
        <div className="space-y-6">
          <div className="p-3.5 rounded-md border border-[#E5E0D6] bg-[#FAF9F6] text-xs text-[#364354]">
            Compliance safeguard: Do not store official government/portal passwords or impersonate clients. Use client-supervised sessions only.
          </div>
          <form
            onSubmit={(e) =>
              void submitSimple(
                '/api/ops/applications',
                { clientId: Number(appClientId), applicationType: appType, portalName: appPortal, title: appTitle, deadline: appDeadline },
                () => {
                  setAppTitle('');
                  setAppPortal('');
                  onToast('ok', 'Application assistance record created.');
                },
                e
              )
            }
            className="bg-white border border-[#E5E0D6] rounded-lg p-5 grid grid-cols-1 sm:grid-cols-6 gap-3"
          >
            <select value={appClientId} onChange={(e) => setAppClientId(e.target.value)} className={inputCls} required>
              <option value="">Client *</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.fullName || c.email}</option>)}
            </select>
            <select value={appType} onChange={(e) => setAppType(e.target.value)} className={inputCls}>
              {['job_application', 'university', 'scholarship', 'business_registration', 'government_portal', 'tender', 'supplier_registration', 'visa_prep', 'online_form'].map((t) => (
                <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>
              ))}
            </select>
            <input value={appPortal} onChange={(e) => setAppPortal(e.target.value)} placeholder="Official portal name" className={inputCls} />
            <input value={appTitle} onChange={(e) => setAppTitle(e.target.value)} placeholder="Application title *" className={inputCls} required />
            <input type="date" value={appDeadline} onChange={(e) => setAppDeadline(e.target.value)} className={inputCls} />
            <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-md bg-[#0D1C33] text-white cursor-pointer">Create Case</button>
          </form>

          <div className="bg-white border border-[#E5E0D6] rounded-lg divide-y divide-[#EFECE6] text-sm">
            {appRecords.length === 0 ? (
              <p className="p-6 text-[#667080]">No application assistance cases logged yet.</p>
            ) : appRecords.map((r) => (
              <div key={r.id} className="p-4 flex flex-wrap justify-between items-center gap-3">
                <div>
                  <p className="font-mono text-xs text-[#667080]">{r.appRef} · {r.portalName || r.applicationType}</p>
                  <p className="font-semibold text-[#0D1C33]">{r.title} ({r.clientEmail})</p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusText status={r.reviewStatus} />
                  <select
                    value={r.reviewStatus}
                    onChange={async (e) => {
                      await authFetch(`/api/ops/applications/${r.id}`, { method: 'PATCH', body: JSON.stringify({ reviewStatus: e.target.value }) });
                      await load();
                    }}
                    className="rounded border border-[#D4CDC0] px-2 py-1 text-xs"
                  >
                    {['intake', 'docs_collecting', 'ready_for_review', 'client_confirmed', 'submitted', 'completed'].map((st) => <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>)}
                  </select>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
