import { useEffect, useState } from 'react';
import { get, post, del, money, dateLabel } from '../../lib/api';
import { useToast, Spinner } from '../../lib/ui';
import { BarChart } from '../../components/Charts';
import { IconPlus, IconTrash, IconChart } from '../../components/Icons';

export default function Reports() {
  const { ok, err } = useToast();
  const [series, setSeries] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [form, setForm] = useState({ title: '', category: 'General', amount: '', spentAt: new Date().toISOString().slice(0, 10) });
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const [s, e] = await Promise.all([get('/app/reports'), get('/app/expenses')]);
      setSeries(s);
      setExpenses(e);
    } catch (e) {
      err(e.message);
      setSeries([]);
    }
  };
  useEffect(() => { load(); }, []);

  const addExpense = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await post('/app/expenses', form);
      setForm({ title: '', category: 'General', amount: '', spentAt: new Date().toISOString().slice(0, 10) });
      await load();
      ok('Expense recorded.');
    } catch (e2) {
      err(e2.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id) => {
    try { await del(`/app/expenses/${id}`); await load(); ok('Expense removed.'); } catch (e) { err(e.message); }
  };

  if (!series) return <Spinner label="Building your report" />;

  const totals = series.reduce((acc, m) => ({ income: acc.income + m.income, expense: acc.expense + m.expense, profit: acc.profit + m.profit }), { income: 0, expense: 0, profit: 0 });

  return (
    <>
      <div>
        <span className="eyebrow">Business Cloud</span>
        <h1 style={{ fontSize: 'clamp(1.4rem, 2.4vw, 1.9rem)', marginTop: '0.3rem' }}>Reports</h1>
        <p className="small muted">Real figures from the records you enter — nothing is estimated.</p>
      </div>

      <div className="grid grid-3">
        <div className="card kpi"><span className="kpi-label">Income (paid)</span><span className="kpi-value">{money(totals.income)}</span></div>
        <div className="card kpi"><span className="kpi-label">Expenses</span><span className="kpi-value">{money(totals.expense)}</span></div>
        <div className="card kpi"><span className="kpi-label">Profit</span><span className="kpi-value" style={{ color: totals.profit >= 0 ? '#7fe0a8' : '#ff9a9d' }}>{money(totals.profit)}</span></div>
      </div>

      <div className="card">
        <div className="row-between" style={{ marginBottom: '0.8rem' }}>
          <strong>Monthly performance</strong>
          <span className="badge badge-blue">Last 6 months</span>
        </div>
        <BarChart data={series} height={250} />
      </div>

      <div className="grid" style={{ gridTemplateColumns: '1.3fr 0.7fr', alignItems: 'start' }}>
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '1rem 1.2rem' }}><strong>Expenses</strong></div>
          <div className="table-wrap" style={{ border: 0, borderTop: '1px solid var(--border)', borderRadius: 0 }}>
            <table>
              <thead><tr><th>Item</th><th>Category</th><th>Date</th><th className="td-right">Amount</th><th /></tr></thead>
              <tbody>
                {expenses.map((e) => (
                  <tr key={e.id}>
                    <td className="small">{e.title}</td>
                    <td className="small muted">{e.category}</td>
                    <td className="small muted">{dateLabel(e.spentAt)}</td>
                    <td className="td-right mono small">{money(e.amount)}</td>
                    <td className="td-right">
                      <button className="btn btn-ghost btn-sm" onClick={() => remove(e.id)} aria-label={`Delete ${e.title}`}><IconTrash width="13" height="13" /></button>
                    </td>
                  </tr>
                ))}
                {!expenses.length ? <tr><td colSpan={5} className="muted small">No expenses recorded.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </div>

        <form className="card stack" onSubmit={addExpense}>
          <strong className="small">Record an expense</strong>
          <label className="field"><span className="label">What did you pay for?</span><input className="input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Stock purchase" /></label>
          <div className="grid grid-2" style={{ gap: '0.6rem' }}>
            <label className="field"><span className="label">Category</span><input className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></label>
            <label className="field"><span className="label">Amount</span><input className="input" type="number" step="0.01" min="0.01" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></label>
          </div>
          <label className="field"><span className="label">Date</span><input className="input" type="date" value={form.spentAt} onChange={(e) => setForm({ ...form, spentAt: e.target.value })} /></label>
          <button className="btn btn-primary btn-block" disabled={busy}><IconPlus width="15" height="15" /> {busy ? 'Saving…' : 'Add expense'}</button>
        </form>
      </div>

      {!series.length ? (
        <div className="empty"><IconChart /><strong>No paid invoices yet.</strong><span className="small">Mark an invoice as paid and it appears here.</span></div>
      ) : null}
    </>
  );
}
