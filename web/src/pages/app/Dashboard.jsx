import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { get, money, dateLabel } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { BarChart } from '../../components/Charts';
import { Spinner } from '../../lib/ui';
import { IconUsers, IconBox, IconInvoice, IconChart, IconSpark, IconArrow, IconStore, IconWallet } from '../../components/Icons';
import AdSlot from '../../components/AdSlot';

const STATUS_TONE = { paid: 'badge-ok', sent: 'badge-blue', draft: '', overdue: 'badge-bad', cancelled: 'badge-warn' };

export default function Dashboard() {
  const { company } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    get('/app/overview').then(setData).catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="form-error">{error}</div>;
  if (!data) return <Spinner label="Loading your dashboard" />;

  const { kpis, series, lowStock, recentInvoices, notifications, subscription } = data;
  const usage = [
    ['Customers', kpis.customers, subscription.limits.customers],
    ['Products', kpis.products, subscription.limits.products],
    ['AI questions today', 0, subscription.limits.ai_day],
  ];

  return (
    <>
      <div className="row-between" style={{ flexWrap: 'wrap', gap: '0.8rem' }}>
        <div>
          <span className="eyebrow">Dashboard</span>
          <h1 style={{ fontSize: 'clamp(1.5rem, 2.6vw, 2rem)', marginTop: '0.35rem' }}>
            {company?.name || 'Your business'}
          </h1>
          <p className="small muted">Here is how the business is doing today.</p>
        </div>
        <div className="row-wrap">
          <Link to="/app/invoices" className="btn btn-primary btn-sm">New invoice</Link>
          <Link to="/app/ai" className="btn btn-ghost btn-sm"><IconSpark width="15" height="15" /> Ask SMART AI</Link>
        </div>
      </div>

      <div className="grid grid-4">
        <div className="card kpi">
          <span className="kpi-label">Revenue collected</span>
          <span className="kpi-value">{money(kpis.revenue)}</span>
          <span className="kpi-foot">From paid invoices</span>
        </div>
        <div className="card kpi">
          <span className="kpi-label">Outstanding</span>
          <span className="kpi-value">{money(kpis.outstanding)}</span>
          <span className="kpi-foot">Sent + overdue invoices</span>
        </div>
        <div className="card kpi">
          <span className="kpi-label">Expenses</span>
          <span className="kpi-value">{money(kpis.expenses)}</span>
          <span className="kpi-foot">All recorded spending</span>
        </div>
        <div className="card kpi">
          <span className="kpi-label">Profit</span>
          <span className="kpi-value" style={{ color: kpis.profit >= 0 ? '#7fe0a8' : '#ff9a9d' }}>{money(kpis.profit)}</span>
          <span className="kpi-foot">Collected minus expenses</span>
        </div>
      </div>

      <AdSlot placement="app_home" compact />

      <div className="grid" style={{ gridTemplateColumns: '1.5fr 1fr', alignItems: 'start' }}>
        <div className="card">
          <div className="row-between" style={{ marginBottom: '0.9rem' }}>
            <strong>Income vs expenses</strong>
            <span className="badge badge-blue">Last 6 months</span>
          </div>
          <BarChart data={series} height={230} />
        </div>

        <div className="stack">
          <div className="card">
            <strong className="small">Quick access</strong>
            <div className="grid grid-2" style={{ marginTop: '0.7rem', gap: '0.5rem' }}>
              <Link to="/app/customers" className="btn btn-ghost btn-sm"><IconUsers width="15" height="15" /> Customers</Link>
              <Link to="/app/products" className="btn btn-ghost btn-sm"><IconBox width="15" height="15" /> Products</Link>
              <Link to="/app/invoices" className="btn btn-ghost btn-sm"><IconInvoice width="15" height="15" /> Invoices</Link>
              <Link to="/app/reports" className="btn btn-ghost btn-sm"><IconChart width="15" height="15" /> Reports</Link>
              <Link to="/app/marketplace" className="btn btn-ghost btn-sm"><IconStore width="15" height="15" /> Sell</Link>
              <Link to="/app/billing" className="btn btn-ghost btn-sm"><IconWallet width="15" height="15" /> Plan</Link>
            </div>
          </div>

          <div className="card">
            <div className="row-between">
              <strong className="small">Plan usage</strong>
              <span className="badge badge-violet">{subscription.name}</span>
            </div>
            <div className="stack" style={{ marginTop: '0.7rem', gap: '0.7rem' }}>
              {usage.map(([label, used, cap]) => {
                const pct = cap < 0 ? 0 : Math.min(100, Math.round((used / Math.max(1, cap)) * 100));
                return (
                  <div key={label}>
                    <div className="row-between tiny muted" style={{ marginBottom: 4 }}>
                      <span>{label}</span><span>{cap < 0 ? 'Custom' : `${used} / ${cap}`}</span>
                    </div>
                    <div style={{ height: 6, borderRadius: 99, background: 'var(--surface-2)', overflow: 'hidden' }}>
                      <div style={{ width: `${cap < 0 ? 12 : pct}%`, height: '100%', background: 'var(--grad)' }} />
                    </div>
                  </div>
                );
              })}
            </div>
            <Link to="/app/billing" className="btn btn-ghost btn-sm btn-block" style={{ marginTop: '0.8rem' }}>Manage plan</Link>
          </div>
        </div>
      </div>

      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="row-between" style={{ padding: '1rem 1.2rem' }}>
            <strong>Recent invoices</strong>
            <Link to="/app/invoices" className="small" style={{ color: '#9dc0ff' }}>View all <IconArrow width="13" height="13" style={{ display: 'inline', verticalAlign: '-2px' }} /></Link>
          </div>
          <div className="table-wrap" style={{ border: 0, borderTop: '1px solid var(--border)', borderRadius: 0 }}>
            <table>
              <thead><tr><th>Invoice</th><th>Customer</th><th>Date</th><th className="td-right">Total</th><th>Status</th></tr></thead>
              <tbody>
                {recentInvoices.map((i) => (
                  <tr key={i.id}>
                    <td className="mono small">{i.number}</td>
                    <td className="small">{i.customer || '—'}</td>
                    <td className="small muted">{dateLabel(i.issueDate)}</td>
                    <td className="td-right mono small">{money(i.total)}</td>
                    <td><span className={`badge ${STATUS_TONE[i.status] || ''}`}>{i.status}</span></td>
                  </tr>
                ))}
                {!recentInvoices.length ? <tr><td colSpan={5} className="muted small">No invoices yet.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="row-between">
              <strong className="small">Low stock</strong>
              <Link to="/app/products" className="small" style={{ color: '#9dc0ff' }}>Restock</Link>
            </div>
            <div className="stack" style={{ marginTop: '0.7rem', gap: '0.5rem' }}>
              {lowStock.length ? lowStock.map((p) => (
                <div key={p.id} className="row-between" style={{ gap: '0.6rem' }}>
                  <span className="small">{p.name}</span>
                  <span className={`badge ${p.stock === 0 ? 'badge-bad' : 'badge-warn'}`}>{p.stock} left</span>
                </div>
              )) : <span className="small muted">Everything is above its reorder level.</span>}
            </div>
          </div>

          <div className="card">
            <strong className="small">Notifications</strong>
            <div className="stack" style={{ marginTop: '0.7rem', gap: '0.55rem' }}>
              {notifications.length ? notifications.slice(0, 4).map((n) => (
                <div key={n.id} className="row" style={{ gap: '0.5rem', alignItems: 'flex-start' }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', marginTop: 7, background: n.read ? 'var(--border-strong)' : 'var(--blue)', flex: 'none' }} />
                  <div>
                    <div className="small" style={{ fontWeight: 600 }}>{n.title}</div>
                    <div className="tiny muted">{n.body}</div>
                  </div>
                </div>
              )) : <span className="small muted">No notifications.</span>}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
