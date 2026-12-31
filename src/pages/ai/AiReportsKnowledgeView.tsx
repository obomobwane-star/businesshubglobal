import { BookOpen, Download, FileBarChart2, RefreshCw, Sparkles, Workflow } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { StatusText } from '../../components/StatusText';
import { authFetch } from '../../lib/firebase';
import { downloadPrintableDocument } from '../../lib/pdfExport';

interface AiReportsKnowledgeViewProps {
  onToast: (kind: 'ok' | 'err', text: string) => void;
  canManageReports: boolean;
  canViewKnowledge: boolean;
  canManageKnowledge: boolean;
  canViewWorkflows: boolean;
  canManageWorkflows: boolean;
}

export function AiReportsKnowledgeView({
  onToast,
  canManageReports,
  canViewKnowledge,
  canManageKnowledge,
  canViewWorkflows,
  canManageWorkflows,
}: AiReportsKnowledgeViewProps) {
  const defaultTab = canManageReports ? 'reports' : canViewKnowledge ? 'rag' : 'workflows';
  const [subTab, setSubTab] = useState<'reports' | 'rag' | 'workflows'>(defaultTab);
  const [reports, setReports] = useState<any[]>([]);
  const [runs, setRuns] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);

  // Report form
  const [rType, setRType] = useState('agency_performance');
  const [rDays, setRDays] = useState(30);
  const [rTitle, setRTitle] = useState('');

  // RAG form
  const [question, setQuestion] = useState('');
  const [ragAnswer, setRagAnswer] = useState<{ answer: string; citations: Array<{ ref: string; title: string }> } | null>(null);

  // Workflow form
  const [wTrigger, setWTrigger] = useState('weekly_project_digest');
  const [wAction, setWAction] = useState('summary');
  const [wInput, setWInput] = useState('');

  const loadData = useCallback(async () => {
    try {
      if (canManageReports) {
        const res = await authFetch('/api/ai/reports');
        if (res.ok) setReports((await res.json()).reports ?? []);
      }
      if (canViewWorkflows) {
        const res = await authFetch('/api/ai/workflows');
        if (res.ok) setRuns((await res.json()).runs ?? []);
      }
    } catch {
      onToast('err', 'Failed to load reports/workflows.');
    }
  }, [canManageReports, canViewWorkflows, onToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleGenerateReport(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await authFetch('/api/ai/reports/generate', {
        method: 'POST',
        body: JSON.stringify({ reportType: rType, periodDays: rDays, title: rTitle }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Report generation failed.');
      setRTitle('');
      onToast('ok', `Report ${data.report.reportRef} archived.`);
      await loadData();
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : 'Failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleAskRag(e: FormEvent) {
    e.preventDefault();
    if (!question.trim()) return;
    setBusy(true);
    try {
      const res = await authFetch('/api/ai/knowledge/ask', {
        method: 'POST',
        body: JSON.stringify({ question }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Knowledge query failed.');
      setRagAnswer({ answer: data.answer, citations: data.citations ?? [] });
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : 'Failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleReindex() {
    setBusy(true);
    try {
      const res = await authFetch('/api/ai/knowledge/reindex', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Reindex failed.');
      onToast('ok', `Indexed ${data.documentsIndexed} knowledge docs into ${data.chunksCreated} permission-scoped chunks.`);
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : 'Failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRunWorkflow(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await authFetch('/api/ai/workflows/run', {
        method: 'POST',
        body: JSON.stringify({ triggerEvent: wTrigger, actionType: wAction, inputSummary: wInput }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Workflow draft failed.');
      setWInput('');
      onToast('ok', `Workflow run ${data.run.runRef} queued for human approval.`);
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
          <h2 className="font-display text-xl font-bold text-[#0D1C33]">AI Reports, Knowledge Copilot &amp; Workflows</h2>
          <p className="text-xs text-[#667080] mt-0.5">
            Printable reports grounded in verified DB snapshots, citation-backed RAG over SOPs, and approval-gated AI workflows.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canManageReports && (
            <button type="button" onClick={() => setSubTab('reports')} className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md cursor-pointer ${subTab === 'reports' ? 'bg-[#0D1C33] text-white' : 'bg-white border border-[#D4CDC0] text-[#364354]'}`}>
              <FileBarChart2 className="w-3.5 h-3.5" /> Reports ({reports.length})
            </button>
          )}
          {canViewKnowledge && (
            <button type="button" onClick={() => setSubTab('rag')} className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md cursor-pointer ${subTab === 'rag' ? 'bg-[#0D1C33] text-white' : 'bg-white border border-[#D4CDC0] text-[#364354]'}`}>
              <BookOpen className="w-3.5 h-3.5" /> Knowledge Copilot
            </button>
          )}
          {canViewWorkflows && (
            <button type="button" onClick={() => setSubTab('workflows')} className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md cursor-pointer ${subTab === 'workflows' ? 'bg-[#0D1C33] text-white' : 'bg-white border border-[#D4CDC0] text-[#364354]'}`}>
              <Workflow className="w-3.5 h-3.5" /> Workflow Queue ({runs.length})
            </button>
          )}
        </div>
      </div>

      {subTab === 'reports' && canManageReports && (
        <div className="space-y-6">
          <form onSubmit={handleGenerateReport} className="bg-white border border-[#E5E0D6] rounded-lg p-6 grid grid-cols-1 sm:grid-cols-4 gap-3">
            <select value={rType} onChange={(e) => setRType(e.target.value)} className="rounded-md border border-[#D4CDC0] px-3 py-2 text-xs bg-white">
              <option value="agency_performance">Agency Performance</option>
              <option value="revenue_profit">Revenue &amp; Outstanding</option>
              <option value="sales_pipeline">Sales Pipeline</option>
              <option value="marketing_campaigns">Marketing &amp; Campaigns</option>
              <option value="project_delivery">Project Delivery</option>
              <option value="growth_opportunities">Growth Opportunities</option>
            </select>
            <select value={rDays} onChange={(e) => setRDays(Number(e.target.value))} className="rounded-md border border-[#D4CDC0] px-3 py-2 text-xs bg-white">
              <option value={7}>7 Days</option>
              <option value={30}>30 Days</option>
              <option value={90}>90 Days</option>
              <option value={365}>12 Months</option>
            </select>
            <input value={rTitle} onChange={(e) => setRTitle(e.target.value)} placeholder="Custom report title..." className="rounded-md border border-[#D4CDC0] px-3 py-2 text-sm" />
            <button type="submit" disabled={busy} className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-md bg-[#0D1C33] text-white cursor-pointer disabled:opacity-50">
              <Sparkles className="w-4 h-4" /> Generate Report
            </button>
          </form>

          <div className="space-y-4">
            {reports.map((rep) => (
              <div key={rep.id} className="bg-white border border-[#E5E0D6] rounded-lg p-5 space-y-3">
                <div className="flex flex-wrap justify-between items-start gap-2">
                  <div>
                    <p className="font-mono text-[11px] text-[#667080]">{rep.reportRef} · {rep.periodDays}d · {rep.modelUsed}</p>
                    <h3 className="font-display text-base font-bold text-[#0D1C33]">{rep.title}</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusText status={rep.status} />
                    <button
                      type="button"
                      onClick={() =>
                        downloadPrintableDocument({
                          fileName: `Report-${rep.reportRef}`,
                          docType: 'Executive AI Report',
                          reference: rep.reportRef,
                          title: rep.title,
                          fields: [
                            { label: 'Report Type', value: rep.reportType },
                            { label: 'Period', value: `${rep.periodDays} days` },
                            { label: 'Generated Model', value: rep.modelUsed },
                          ],
                          sections: [
                            { heading: 'Verified Narrative & Recommendations', content: rep.narrative },
                            { heading: 'Missing Data & Caveats', content: (rep.missingDataNotes ?? []).join('\n') || 'None noted' },
                          ],
                        })
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded border border-[#D4CDC0] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> Printable PDF
                    </button>
                  </div>
                </div>
                <p className="text-xs text-[#364354] whitespace-pre-wrap bg-[#FAF9F6] border border-slate-100 rounded p-3 max-h-64 overflow-y-auto">
                  {rep.narrative}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'rag' && canViewKnowledge && (
        <div className="space-y-5">
          <div className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[#435061]">
                Answers are strictly retrieved from internal SOPs matching your role permissions and enclosed in prompt-injection safe delimiters.
              </p>
              {canManageKnowledge && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleReindex}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border border-[#D4CDC0] hover:bg-[#FAF9F6] cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Re-index SOPs
                </button>
              )}
            </div>
            <form onSubmit={handleAskRag} className="flex gap-2">
              <input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask about internal SOPs, onboarding, policies, or checklists..."
                className="flex-1 rounded-md border border-[#D4CDC0] px-3.5 py-2 text-sm"
              />
              <button type="submit" disabled={busy} className="px-5 py-2 text-sm font-semibold rounded-md bg-[#0D1C33] text-white cursor-pointer disabled:opacity-50">
                Ask Copilot
              </button>
            </form>
          </div>

          {ragAnswer && (
            <div className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-4">
              <p className="text-sm text-[#1E2B3D] whitespace-pre-wrap">{ragAnswer.answer}</p>
              <div className="pt-3 border-t border-slate-100">
                <p className="text-[11px] font-bold uppercase text-[#667080] mb-1.5">Retrieved Citations</p>
                {ragAnswer.citations.length === 0 ? (
                  <p className="text-xs text-slate-400">No indexed SOP chunks matched this query.</p>
                ) : (
                  <ul className="space-y-1 text-xs">
                    {ragAnswer.citations.map((c, idx) => (
                      <li key={idx} className="font-mono text-[#1E4E8C]">{c.ref} — <span className="font-sans text-[#364354]">{c.title}</span></li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {subTab === 'workflows' && canViewWorkflows && (
        <div className="space-y-6">
          {canManageWorkflows && (
            <form onSubmit={handleRunWorkflow} className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-4">
              <h3 className="font-display text-base font-bold text-[#0D1C33]">Draft AI Workflow Output (Approval Required)</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input value={wTrigger} onChange={(e) => setWTrigger(e.target.value)} placeholder="Trigger key" className="rounded-md border border-[#D4CDC0] px-3 py-2 text-sm" />
                <select value={wAction} onChange={(e) => setWAction(e.target.value)} className="rounded-md border border-[#D4CDC0] px-3 py-2 text-sm bg-white">
                  <option value="summary">Summarize Status</option>
                  <option value="draft_email">Draft Client Email</option>
                  <option value="create_task">Suggest Task Breakdown</option>
                  <option value="recommend_next_step">Recommend Next Step</option>
                  <option value="prepare_report">Prepare Executive Brief</option>
                </select>
              </div>
              <textarea rows={2} value={wInput} onChange={(e) => setWInput(e.target.value)} placeholder="Provide project/inquiry/ticket context..." className="w-full rounded-md border border-[#D4CDC0] px-3 py-2 text-sm" required />
              <button type="submit" disabled={busy} className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold rounded-md bg-[#0D1C33] text-white cursor-pointer disabled:opacity-50">
                <Sparkles className="w-4 h-4" /> Run Draft Workflow
              </button>
            </form>
          )}

          <div className="space-y-3">
            {runs.map((run) => (
              <div key={run.id} className="bg-white border border-[#E5E0D6] rounded-lg p-5 space-y-3 text-sm">
                <div className="flex flex-wrap justify-between gap-2">
                  <div>
                    <p className="font-mono text-[11px] text-[#667080]">{run.runRef} · {run.triggerEvent} · {run.actionType}</p>
                    <p className="text-xs text-[#435061] mt-0.5">{run.inputSummary}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusText status={run.status} />
                    {canManageWorkflows && run.status === 'pending_approval' && (
                      <>
                        <button
                          type="button"
                          onClick={async () => {
                            await authFetch(`/api/ai/workflows/${run.id}/decision`, {
                              method: 'PATCH',
                              body: JSON.stringify({ decision: 'approved' }),
                            });
                            await loadData();
                          }}
                          className="px-2.5 py-1 text-xs font-semibold rounded bg-emerald-700 text-white cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await authFetch(`/api/ai/workflows/${run.id}/decision`, {
                              method: 'PATCH',
                              body: JSON.stringify({ decision: 'rejected' }),
                            });
                            await loadData();
                          }}
                          className="px-2.5 py-1 text-xs font-semibold rounded border border-red-200 text-red-700 cursor-pointer"
                        >
                          Reject
                        </button>
                      </>
                    )}
                  </div>
                </div>
                <p className="text-xs text-[#364354] whitespace-pre-wrap bg-[#FAF9F6] border border-slate-100 rounded p-3">
                  {run.aiOutput}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
