import { Activity, CheckCircle2, RefreshCw, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { StatusText } from '../../components/StatusText';
import { authFetch } from '../../lib/firebase';

interface AiProviderAdminViewProps {
  onToast: (kind: 'ok' | 'err', text: string) => void;
}

export function AiProviderAdminView({ onToast }: AiProviderAdminViewProps) {
  const [config, setConfig] = useState<any | null>(null);
  const [usage, setUsage] = useState<any | null>(null);
  const [defaultModel, setDefaultModel] = useState('gemini-helium');
  const [dailyLimitPerUser, setDailyLimitPerUser] = useState(60);
  const [globalDailyLimit, setGlobalDailyLimit] = useState(500);
  const [allowClientAssistant, setAllowClientAssistant] = useState(true);
  const [enabledFeatures, setEnabledFeatures] = useState<Record<string, boolean>>({});
  const [testReply, setTestReply] = useState('');
  const [busy, setBusy] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [cRes, uRes] = await Promise.all([
        authFetch('/api/ai/admin/config'),
        authFetch('/api/ai/admin/usage'),
      ]);
      if (cRes.ok) {
        const cData = await cRes.json();
        setConfig(cData);
        setDefaultModel(cData.defaultModel || 'gemini-helium');
        setDailyLimitPerUser(cData.dailyLimitPerUser ?? 60);
        setGlobalDailyLimit(cData.globalDailyLimit ?? 500);
        setAllowClientAssistant(Boolean(cData.allowClientAssistant));
        setEnabledFeatures(cData.enabledFeatures ?? {});
      }
      if (uRes.ok) {
        setUsage(await uRes.json());
      }
    } catch {
      onToast('err', 'Failed to load AI provider settings.');
    }
  }, [onToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleSaveConfig(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await authFetch('/api/ai/admin/config', {
        method: 'PUT',
        body: JSON.stringify({
          defaultModel,
          dailyLimitPerUser: Number(dailyLimitPerUser),
          globalDailyLimit: Number(globalDailyLimit),
          allowClientAssistant,
          enabledFeatures,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save config.');
      setConfig(data);
      onToast('ok', 'AI provider governance settings saved.');
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleTestConnection() {
    setBusy(true);
    setTestReply('');
    try {
      const res = await authFetch('/api/ai/admin/test-connection', {
        method: 'POST',
        body: JSON.stringify({ model: defaultModel }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Connection test failed.');
      setTestReply(`Connected (${data.model} · ${data.latencyMs}ms): "${data.reply}"`);
      onToast('ok', 'Server-side AI connection verified.');
      await loadAll();
    } catch (err) {
      setTestReply('');
      onToast('err', err instanceof Error ? err.message : 'Connection test failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0D1C33]">AI Usage, Quotas &amp; Provider Governance</h2>
          <p className="text-xs text-[#667080] mt-0.5">
            API credentials are managed strictly in server environment secrets — never exposed or entered in the browser UI.
          </p>
        </div>
        <button
          type="button"
          onClick={loadAll}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border border-[#D4CDC0] bg-white cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {/* Server-side status */}
      <div className="bg-white border border-[#E5E0D6] rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#1E4E8C]" />
            <span className="font-display text-sm font-bold text-[#0D1C33]">Server-Side Gemini Provider</span>
            {config && <StatusText status={config.status} />}
          </div>
          <p className="text-xs text-[#435061]">{config?.message || 'Checking server status...'}</p>
          {testReply && (
            <p className="text-xs text-emerald-700 font-medium flex items-center gap-1.5 mt-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> {testReply}
            </p>
          )}
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={handleTestConnection}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] cursor-pointer disabled:opacity-50"
        >
          <Activity className="w-3.5 h-3.5" /> Test Live Connection
        </button>
      </div>

      {/* Usage KPIs */}
      {usage?.summary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Recent AI Requests', value: usage.summary.totalCalls },
            { label: 'Errors / Blocked', value: usage.summary.totalErrors },
            { label: 'Estimated Tokens', value: usage.summary.totalTokens.toLocaleString() },
            { label: 'Avg Latency', value: `${usage.summary.avgLatencyMs} ms` },
          ].map((k) => (
            <div key={k.label} className="bg-white border border-[#E5E0D6] rounded-lg p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#667080]">{k.label}</p>
              <p className="font-display text-2xl font-bold text-[#0D1C33] tabular-nums mt-1">{k.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Config Form */}
      <form onSubmit={handleSaveConfig} className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-5">
        <h3 className="font-display text-base font-bold text-[#0D1C33]">Model, Quotas &amp; Module Toggles</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#435061] mb-1">Default Model</label>
            <select
              value={defaultModel}
              onChange={(e) => setDefaultModel(e.target.value)}
              className="w-full rounded-md border border-[#D4CDC0] px-3 py-2 text-sm bg-white"
            >
              {(config?.availableModels ?? []).map((m: any) => (
                <option key={m.id} value={m.id}>{m.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#435061] mb-1">Daily Limit / User</label>
            <input
              type="number"
              min={1}
              max={5000}
              value={dailyLimitPerUser}
              onChange={(e) => setDailyLimitPerUser(Number(e.target.value))}
              className="w-full rounded-md border border-[#D4CDC0] px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#435061] mb-1">Global Daily Limit</label>
            <input
              type="number"
              min={1}
              max={50000}
              value={globalDailyLimit}
              onChange={(e) => setGlobalDailyLimit(Number(e.target.value))}
              className="w-full rounded-md border border-[#D4CDC0] px-3 py-2 text-sm tabular-nums"
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm font-medium text-[#364354]">
          <input
            type="checkbox"
            checked={allowClientAssistant}
            onChange={(e) => setAllowClientAssistant(e.target.checked)}
          />
          Enable Client-Facing AI Assistant in `/portal`
        </label>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 pt-2 border-t border-slate-100">
          {Object.keys(enabledFeatures).map((key) => (
            <label key={key} className="flex items-center gap-2 text-xs text-[#364354]">
              <input
                type="checkbox"
                checked={Boolean(enabledFeatures[key])}
                onChange={(e) => setEnabledFeatures((prev) => ({ ...prev, [key]: e.target.checked }))}
              />
              {key.replace(/_/g, ' ')}
            </label>
          ))}
        </div>

        <button
          type="submit"
          disabled={busy}
          className="px-5 py-2.5 text-sm font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] cursor-pointer disabled:opacity-50"
        >
          Save Governance Settings
        </button>
      </form>

      {/* Usage Chart */}
      {usage?.byFeature?.length > 0 && (
        <div className="bg-white border border-[#E5E0D6] rounded-lg p-6">
          <h3 className="font-display text-sm font-bold text-[#0D1C33] mb-4">AI Usage by Module</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={usage.byFeature}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="feature" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="calls" fill="#1E4E8C" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Logs Table */}
      <div className="bg-white border border-[#E5E0D6] rounded-lg overflow-hidden">
        <div className="px-5 py-3 bg-[#FAF9F6] border-b border-[#E5E0D6] font-display text-sm font-bold text-[#0D1C33]">
          Recent AI Request Audit Log
        </div>
        {!usage?.logs?.length ? (
          <p className="p-6 text-sm text-[#667080]">No AI requests logged yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF9F6] border-b border-[#E5E0D6] text-[#435061]">
                <tr>
                  <th className="py-2.5 px-4">Feature</th>
                  <th className="py-2.5 px-4">Model</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Tokens</th>
                  <th className="py-2.5 px-4">Latency</th>
                  <th className="py-2.5 px-4">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE6]">
                {usage.logs.slice(0, 30).map((log: any) => (
                  <tr key={log.id}>
                    <td className="py-2.5 px-4 font-mono">{log.feature}</td>
                    <td className="py-2.5 px-4">{log.model}</td>
                    <td className="py-2.5 px-4"><StatusText status={log.status} /></td>
                    <td className="py-2.5 px-4 tabular-nums">{log.estimatedTokens}</td>
                    <td className="py-2.5 px-4 tabular-nums">{log.latencyMs}ms</td>
                    <td className="py-2.5 px-4 text-slate-400 tabular-nums">{new Date(log.createdAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
