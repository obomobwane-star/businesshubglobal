import { Download, Globe, PenTool, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { StatusText } from '../../components/StatusText';
import { authFetch } from '../../lib/firebase';
import { downloadPrintableDocument } from '../../lib/pdfExport';

interface AiContentSeoViewProps {
  onToast: (kind: 'ok' | 'err', text: string) => void;
  canUseContent: boolean;
  canManageSeo: boolean;
}

export function AiContentSeoView({ onToast, canUseContent, canManageSeo }: AiContentSeoViewProps) {
  const [subTab, setSubTab] = useState<'content' | 'seo'>(canUseContent ? 'content' : 'seo');
  const [drafts, setDrafts] = useState<any[]>([]);
  const [audits, setAudits] = useState<any[]>([]);
  const [analyticsStatus, setAnalyticsStatus] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);

  // Content Studio form
  const [action, setAction] = useState('generate');
  const [contentType, setContentType] = useState('social_caption');
  const [platform, setPlatform] = useState('linkedin');
  const [tone, setTone] = useState('executive');
  const [targetLanguage, setTargetLanguage] = useState('Swahili');
  const [title, setTitle] = useState('');
  const [promptBrief, setPromptBrief] = useState('');
  const [sourceText, setSourceText] = useState('');

  // SEO form
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [targetMarket, setTargetMarket] = useState('');
  const [focusKeywords, setFocusKeywords] = useState('');
  const [pageNotes, setPageNotes] = useState('');

  const loadData = useCallback(async () => {
    try {
      if (canUseContent) {
        const res = await authFetch('/api/ai/content');
        if (res.ok) setDrafts((await res.json()).drafts ?? []);
      }
      if (canManageSeo) {
        const res = await authFetch('/api/ai/seo');
        if (res.ok) {
          const data = await res.json();
          setAudits(data.audits ?? []);
          setAnalyticsStatus(data.analyticsStatus ?? []);
        }
      }
    } catch {
      onToast('err', 'Failed to load Content/SEO workspace.');
    }
  }, [canUseContent, canManageSeo, onToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleGenerateContent(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await authFetch('/api/ai/content/generate', {
        method: 'POST',
        body: JSON.stringify({
          action,
          contentType,
          platform,
          tone,
          targetLanguage,
          title,
          promptBrief,
          sourceText,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Content generation failed.');
      onToast('ok', `Draft ${data.draft.draftRef} saved for human review.`);
      setTitle('');
      await loadData();
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : 'Failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRunSeo(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await authFetch('/api/ai/seo/audit', {
        method: 'POST',
        body: JSON.stringify({ websiteUrl, targetMarket, focusKeywords, pageNotes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'SEO audit failed.');
      onToast('ok', `SEO audit ${data.audit.auditRef} created.`);
      setWebsiteUrl('');
      setPageNotes('');
      await loadData();
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : 'Failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0D1C33]">AI Content Studio &amp; SEO Growth Tools</h2>
          <p className="text-xs text-[#667080] mt-0.5">
            Draft, rewrite, shorten, expand, translate, adapt tone, generate 3 variations, and run honest website SEO audits.
          </p>
        </div>
        <div className="flex gap-2">
          {canUseContent && (
            <button
              type="button"
              onClick={() => setSubTab('content')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md cursor-pointer ${
                subTab === 'content' ? 'bg-[#0D1C33] text-white' : 'bg-white border border-[#D4CDC0] text-[#364354]'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" /> Content Studio ({drafts.length})
            </button>
          )}
          {canManageSeo && (
            <button
              type="button"
              onClick={() => setSubTab('seo')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md cursor-pointer ${
                subTab === 'seo' ? 'bg-[#0D1C33] text-white' : 'bg-white border border-[#D4CDC0] text-[#364354]'
              }`}
            >
              <Globe className="w-3.5 h-3.5" /> SEO Audits ({audits.length})
            </button>
          )}
        </div>
      </div>

      {subTab === 'content' && canUseContent && (
        <div className="space-y-6">
          <form onSubmit={handleGenerateContent} className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <select value={action} onChange={(e) => setAction(e.target.value)} className="rounded-md border border-[#D4CDC0] px-3 py-2 text-xs bg-white">
                <option value="generate">Generate New</option>
                <option value="rewrite">Rewrite</option>
                <option value="improve">Improve Clarity</option>
                <option value="shorten">Shorten</option>
                <option value="expand">Expand</option>
                <option value="translate">Translate</option>
                <option value="tone">Change Tone</option>
                <option value="adapt">Adapt Platform</option>
                <option value="alternatives">3 Alternatives</option>
              </select>
              <select value={contentType} onChange={(e) => setContentType(e.target.value)} className="rounded-md border border-[#D4CDC0] px-3 py-2 text-xs bg-white">
                <option value="social_caption">Social Caption</option>
                <option value="ad_copy">Ad Copy</option>
                <option value="blog_draft">Blog Draft</option>
                <option value="website_copy">Website Copy</option>
                <option value="business_profile">Business Profile</option>
                <option value="product_description">Product Description</option>
                <option value="email_draft">Email Draft</option>
                <option value="campaign_concept">Campaign Concept</option>
                <option value="video_script">Video Script</option>
                <option value="short_video_idea">Short Video Idea</option>
                <option value="creative_brief">Creative Brief</option>
                <option value="content_calendar">Content Calendar</option>
                <option value="brand_voice">Brand Voice Guide</option>
                <option value="presentation_outline">Presentation Outline</option>
                <option value="seo_content">SEO Content</option>
              </select>
              <input value={platform} onChange={(e) => setPlatform(e.target.value)} placeholder="Platform (e.g. LinkedIn)" className="rounded-md border border-[#D4CDC0] px-3 py-2 text-xs" />
              <input value={tone} onChange={(e) => setTone(e.target.value)} placeholder="Tone (e.g. executive)" className="rounded-md border border-[#D4CDC0] px-3 py-2 text-xs" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Draft title (optional)" className="rounded-md border border-[#D4CDC0] px-3 py-2 text-sm" />
              {action === 'translate' && (
                <input value={targetLanguage} onChange={(e) => setTargetLanguage(e.target.value)} placeholder="Target language" className="rounded-md border border-[#D4CDC0] px-3 py-2 text-sm" />
              )}
            </div>
            <textarea
              rows={2}
              value={promptBrief}
              onChange={(e) => setPromptBrief(e.target.value)}
              placeholder="Creative brief / key message..."
              className="w-full rounded-md border border-[#D4CDC0] px-3.5 py-2 text-sm"
            />
            {action !== 'generate' && (
              <textarea
                rows={3}
                value={sourceText}
                onChange={(e) => setSourceText(e.target.value)}
                placeholder="Paste source text to transform..."
                className="w-full rounded-md border border-[#D4CDC0] px-3.5 py-2 text-sm"
              />
            )}
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" /> {busy ? 'Processing...' : 'Run Content Studio'}
            </button>
          </form>

          <div className="space-y-4">
            {drafts.map((d) => (
              <div key={d.id} className="bg-white border border-[#E5E0D6] rounded-lg p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-[11px] text-[#667080]">
                      {d.draftRef} · {d.contentType.replace(/_/g, ' ')} · {d.platform} · {d.tone}
                    </p>
                    <h3 className="font-display text-base font-bold text-[#0D1C33]">{d.title}</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusText status={d.workflowStatus} />
                    {d.workflowStatus !== 'approved' && (
                      <button
                        type="button"
                        onClick={async () => {
                          await authFetch(`/api/ai/content/${d.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ workflowStatus: 'approved' }),
                          });
                          onToast('ok', 'Content draft approved.');
                          await loadData();
                        }}
                        className="px-2.5 py-1 text-xs font-semibold rounded bg-emerald-700 text-white cursor-pointer"
                      >
                        Approve
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        downloadPrintableDocument({
                          fileName: `Content-${d.draftRef}`,
                          docType: 'AI Content Draft',
                          reference: d.draftRef,
                          title: d.title,
                          fields: [
                            { label: 'Type', value: d.contentType },
                            { label: 'Platform', value: d.platform },
                            { label: 'Status', value: d.workflowStatus },
                          ],
                          sections: [{ heading: 'Generated Copy', content: d.generatedBody }],
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded border border-[#D4CDC0] cursor-pointer"
                    >
                      <Download className="w-3 h-3" /> Export
                    </button>
                  </div>
                </div>
                <p className="text-sm text-[#364354] whitespace-pre-wrap bg-[#FAF9F6] border border-slate-100 rounded p-3">
                  {d.generatedBody}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'seo' && canManageSeo && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {analyticsStatus.map((s) => (
              <div key={s.provider} className="bg-[#FAF9F6] border border-[#E5E0D6] rounded-md p-3.5 flex items-center justify-between text-xs">
                <span className="font-semibold text-[#0D1C33]">{s.displayName}</span>
                <StatusText status={s.status} />
              </div>
            ))}
          </div>

          <form onSubmit={handleRunSeo} className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-[#0D1C33]">Create SEO &amp; Website Growth Audit</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} placeholder="https://example.com *" className="rounded-md border border-[#D4CDC0] px-3 py-2 text-sm" required />
              <input value={targetMarket} onChange={(e) => setTargetMarket(e.target.value)} placeholder="Target market / region" className="rounded-md border border-[#D4CDC0] px-3 py-2 text-sm" />
              <input value={focusKeywords} onChange={(e) => setFocusKeywords(e.target.value)} placeholder="Focus keywords" className="rounded-md border border-[#D4CDC0] px-3 py-2 text-sm" />
            </div>
            <textarea rows={2} value={pageNotes} onChange={(e) => setPageNotes(e.target.value)} placeholder="Current page copy/headings or goals..." className="w-full rounded-md border border-[#D4CDC0] px-3 py-2 text-sm" />
            <button type="submit" disabled={busy} className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold rounded-md bg-[#0D1C33] text-white cursor-pointer disabled:opacity-50">
              <Sparkles className="w-4 h-4" /> Run SEO Audit
            </button>
          </form>

          <div className="space-y-4">
            {audits.map((a) => (
              <div key={a.id} className="bg-white border border-[#E5E0D6] rounded-lg p-5 space-y-3">
                <div className="flex flex-wrap justify-between gap-2">
                  <div>
                    <p className="font-mono text-[11px] text-[#667080]">{a.auditRef} · {a.dataSource}</p>
                    <h3 className="font-display text-base font-bold text-[#0D1C33]">{a.websiteUrl}</h3>
                    <p className="text-[11px] text-amber-700 mt-0.5">{a.verifiedMetrics?.sourceLabel}</p>
                  </div>
                  <StatusText status={a.status} />
                </div>
                {a.recommendations?.pageTitleSuggestion && (
                  <p className="text-xs text-[#364354]">
                    <strong>Suggested Title:</strong> {a.recommendations.pageTitleSuggestion}
                  </p>
                )}
                {a.recommendations?.metaDescriptionSuggestion && (
                  <p className="text-xs text-[#364354]">
                    <strong>Meta Description:</strong> {a.recommendations.metaDescriptionSuggestion}
                  </p>
                )}
                {a.tasks?.length > 0 && (
                  <div className="pt-2 border-t border-slate-100">
                    <p className="text-[11px] font-bold text-[#667080] uppercase mb-1">Action Tasks</p>
                    <ul className="space-y-1 text-xs">
                      {a.tasks.map((t: any) => (
                        <li key={t.id} className="flex justify-between">
                          <span>{t.title}</span>
                          <span className="font-mono text-[10px] uppercase text-[#667080]">{t.priority}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
