import { Download, Plus } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { authFetch } from '../../lib/firebase';
import { downloadOpsCsv } from '../../lib/opsExport';

interface Props {
  onToast: (kind: 'ok' | 'err', msg: string) => void;
  canManage: boolean;
}

export function FinanceControlView({ onToast, canManage }: Props) {
  const [data, setData] = useState<any | null>(null);
  const [departments, setDepartments] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);

  // Expense form
  const [category, setCategory] = useState('operating');
  const [vendorName, setVendorName] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10));
  const [deptId, setDeptId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [isPassThrough, setIsPassThrough] = useState(false);

  const inputCls = 'w-full rounded-md border border-[#D4CDC0] bg-white px-3 py-2 text-sm focus:border-[#1E4E8C] focus:outline-none';

  const load = useCallback(async () => {
    const [fRes, dRes, pRes] = await Promise.all([
      authFetch('/api/ops/finance/summary'),
      authFetch('/api/ops/departments'),
      authFetch('/api/ops/projects'),
    ]);
    if (fRes.ok) setData(await fRes.json());
    if (dRes.ok) setDepartments((await dRes.json()).departments ?? []);
    if (pRes.ok) setProjects((await pRes.json()).projects ?? []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleRecordExpense(e: FormEvent) {
    e.preventDefault();
    const res = await authFetch('/api/ops/finance/expenses', {
      method: 'POST',
      body: JSON.stringify({
        category,
        vendorName,
        description,
        amount,
        expenseDate,
        departmentId: deptId ? Number(deptId) : undefined,
        projectId: projectId ? Number(projectId) : undefined,
        isClientPassThrough: isPassThrough || category === 'ad_spend_pass_through',
      }),
    });
    const j = await res.json();
    if (!res.ok) {
      onToast('err', j.error || 'Could not record expense.');
      return;
    }
    setVendorName('');
    setDescription('');
    setAmount('');
    setIsPassThrough(false);
    onToast('ok', `Expense ${j.expense.expenseRef} logged.`);
    await load();
  }

  if (!data) return <p className="text-sm text-[#667080]">Loading financial summary...</p>;
  const t = data.totals;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <p className="text-xs text-[#435061]">
          Client advertising budgets and third-party pass-through funds are explicitly separated from BusinessHub company revenue.
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={async () => {
              await downloadOpsCsv('revenue');
              onToast('ok', 'Revenue CSV exported.');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border border-[#D4CDC0] bg-white cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Revenue CSV
          </button>
          <button
            type="button"
            onClick={async () => {
              await downloadOpsCsv('expenses');
              onToast('ok', 'Expenses CSV exported.');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border border-[#D4CDC0] bg-white cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Expenses CSV
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Company Revenue Received', value: `$${t.companyRevenueReceived.toLocaleString()}` },
          { label: 'Operating Expenses', value: `$${t.operatingExpenses.toLocaleString()}` },
          { label: 'Gross Profit', value: `$${t.grossProfit.toLocaleString()}` },
          { label: 'Gross Margin', value: `${t.grossMarginPct}%` },
          { label: 'Outstanding Receivables', value: `$${t.outstandingReceivables.toLocaleString()}` },
          { label: 'Client Pass-Through Received', value: `$${t.clientPassThroughReceived.toLocaleString()}` },
          { label: 'Ad / Pass-Through Disbursed', value: `$${t.passThroughExpenses.toLocaleString()}` },
        ].map((card) => (
          <div key={card.label} className="bg-white border border-[#E5E0D6] rounded-lg p-5">
            <p className="text-xs font-medium text-[#667080]">{card.label}</p>
            <p className="font-display text-2xl font-bold text-[#0D1C33] tabular-nums mt-1.5">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E5E0D6] rounded-lg p-5">
          <h3 className="font-display text-sm font-bold text-[#0D1C33] mb-3">Revenue by Department</h3>
          <div className="h-56 w-full">
            {data.revenueByDepartment.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">No verified departmental revenue yet.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.revenueByDepartment}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="revenue" name="Revenue ($)" fill="#0D1C33" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="bg-white border border-[#E5E0D6] rounded-lg p-5">
          <h3 className="font-display text-sm font-bold text-[#0D1C33] mb-3">Revenue by Client</h3>
          <div className="h-56 w-full">
            {data.revenueByClient.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">No verified client payments yet.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.revenueByClient}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="revenue" name="Revenue ($)" fill="#1E4E8C" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {canManage && (
        <form onSubmit={handleRecordExpense} className="bg-white border border-[#E5E0D6] rounded-lg p-5 space-y-4">
          <h3 className="font-display text-base font-bold text-[#0D1C33]">Record Expense / Cost</h3>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls}>
              {['operating', 'staff_cost', 'contractor_payment', 'third_party_cost', 'ad_spend_pass_through', 'software_tools', 'refund'].map((c) => (
                <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>
              ))}
            </select>
            <input value={vendorName} onChange={(e) => setVendorName(e.target.value)} placeholder="Vendor / Payee" className={inputCls} />
            <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description *" className={`${inputCls} sm:col-span-2`} required />
            <input type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount ($) *" className={inputCls} required />
            <input type="date" value={expenseDate} onChange={(e) => setExpenseDate(e.target.value)} className={inputCls} required />
            <select value={deptId} onChange={(e) => setDeptId(e.target.value)} className={inputCls}>
              <option value="">Department (optional)</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.code}. {d.name}</option>)}
            </select>
            <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className={inputCls}>
              <option value="">Project (optional)</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.projectRef} — {p.name}</option>)}
            </select>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-[#364354] cursor-pointer">
            <input type="checkbox" checked={isPassThrough} onChange={(e) => setIsPassThrough(e.target.checked)} />
            Client pass-through / ad spend (exclude from BusinessHub operating profit calculation)
          </label>
          <div>
            <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-[#0D1C33] text-white cursor-pointer">
              <Plus className="w-3.5 h-3.5" />
              Save Expense Entry
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-[#E5E0D6] rounded-lg overflow-hidden">
        <div className="p-4 bg-[#FAF9F6] border-b border-[#E5E0D6] font-display text-sm font-bold text-[#0D1C33]">
          Project Profitability &amp; Margin
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#FAF9F6] border-b border-[#E5E0D6] text-xs font-semibold text-[#435061]">
              <tr>
                <th className="py-3 px-4">Project</th>
                <th className="py-3 px-4">Budget</th>
                <th className="py-3 px-4">Collected</th>
                <th className="py-3 px-4">Actual Cost</th>
                <th className="py-3 px-4">Net Margin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE6]">
              {data.projectProfitability.length === 0 ? (
                <tr><td colSpan={5} className="p-6 text-[#667080]">No projects recorded yet.</td></tr>
              ) : data.projectProfitability.map((p: any) => (
                <tr key={p.id}>
                  <td className="py-3 px-4 font-semibold text-[#0D1C33]">{p.projectRef} · {p.name}</td>
                  <td className="py-3 px-4 tabular-nums">${p.budget.toLocaleString()}</td>
                  <td className="py-3 px-4 tabular-nums">${p.collected.toLocaleString()}</td>
                  <td className="py-3 px-4 tabular-nums">${p.actualCost.toLocaleString()}</td>
                  <td className={`py-3 px-4 tabular-nums font-bold ${p.margin < 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                    ${p.margin.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white border border-[#E5E0D6] rounded-lg divide-y divide-[#EFECE6] text-sm">
        <div className="p-4 bg-[#FAF9F6] font-display text-sm font-bold text-[#0D1C33]">Expense Ledger</div>
        {data.expenses.length === 0 ? (
          <p className="p-6 text-[#667080]">No expenses logged yet.</p>
        ) : data.expenses.map((ex: any) => (
          <div key={ex.id} className="p-4 flex justify-between items-center gap-3">
            <div>
              <p className="font-mono text-xs text-[#667080]">{ex.expenseRef} · {ex.category.replace(/_/g, ' ')} · {ex.expenseDate}</p>
              <p className="font-semibold text-[#0D1C33]">{ex.description} {ex.vendorName ? `(${ex.vendorName})` : ''}</p>
            </div>
            <div className="text-right">
              <p className="font-bold tabular-nums">${ex.amount}</p>
              {ex.isClientPassThrough && <p className="text-[11px] text-amber-700">Pass-through</p>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
