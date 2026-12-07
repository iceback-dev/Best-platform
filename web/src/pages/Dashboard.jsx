import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { money, number, relative, labelize } from '../lib/format';
import { ErrorBox, LoadingBlock, Progress, Stat, Badge } from '../components/UI';
import { TrendChart } from '../components/Charts';
import AdSlot from '../components/AdSlot';
import Icon from '../components/Icon';

const INDUSTRY_ACTIONS = {
  retail: [
    { to: '/app/products', label: 'Add stock', icon: 'box' },
    { to: '/app/sales', label: 'Record a sale', icon: 'receipt' },
    { to: '/app/customers', label: 'New customer', icon: 'users' },
  ],
  restaurant: [
    { to: '/app/products', label: 'Menu items', icon: 'box' },
    { to: '/app/sales', label: 'Record an order', icon: 'receipt' },
    { to: '/app/appointments', label: 'Table booking', icon: 'calendar' },
  ],
  school: [
    { to: '/app/customers', label: 'Add learner/guardian', icon: 'users' },
    { to: '/app/invoices', label: 'Raise a fee invoice', icon: 'file' },
    { to: '/app/appointments', label: 'Schedule meeting', icon: 'calendar' },
  ],
  transport: [
    { to: '/app/deliveries', label: 'New delivery', icon: 'truck' },
    { to: '/app/tracking', label: 'Register device', icon: 'pin' },
    { to: '/app/invoices', label: 'Invoice client', icon: 'file' },
  ],
  construction: [
    { to: '/app/projects', label: 'New project', icon: 'layers' },
    { to: '/app/quotations', label: 'Prepare quote', icon: 'clipboard' },
    { to: '/app/suppliers', label: 'Add supplier', icon: 'truck' },
  ],
  general: [
    { to: '/app/customers', label: 'Add customer', icon: 'users' },
    { to: '/app/invoices', label: 'Create invoice', icon: 'file' },
    { to: '/app/products', label: 'Add product', icon: 'box' },
  ],
};

export default function Dashboard() {
  const { company, plan, user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    api('/business/dashboard').then(setData).catch(setError);
  }, [tick]);

  if (error) return <ErrorBox error={error} onRetry={() => setTick((t) => t + 1)} />;
  if (!data) return <LoadingBlock />;

  const { counts, money: cash, series, recent, lowStock, usage } = data;
  const actions = INDUSTRY_ACTIONS[company?.industry] || INDUSTRY_ACTIONS.general;
  const limits = plan?.limits || {};

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Good to see you, {user?.full_name?.split(' ')[0]}</h1>
          <p>{company?.name} · {labelize(company?.industry)} · {company?.currency}</p>
        </div>
        <div className="row wrap">
          <Badge tone="purple">{plan?.name || 'Free'} plan</Badge>
          <Link to="/app/reports" className="btn btn-sm">Reports</Link>
        </div>
      </div>

      <div className="grid four">
        <Stat label="Sales this month" value={money(cash.sales_month, company?.currency)} foot="Paid sales records" icon="receipt" accent />
        <Stat label="Expenses this month" value={money(cash.expenses_month, company?.currency)} foot="Recorded expenses" icon="wallet" />
        <Stat label="Receivables" value={money(cash.receivables, company?.currency)} foot={`${counts.open_invoices} open invoice(s)`} icon="file" />
        <Stat label="Customers" value={number(counts.customers)} foot={`${number(counts.products)} products/services`} icon="users" />
      </div>

      <div className="grid two">
        <div className="card">
          <div className="card-title">
            <h3>Sales and expenses</h3>
            <span className="tiny muted">last 6 months</span>
          </div>
          {series.every((s) => Number(s.sales) === 0 && Number(s.expenses) === 0) ? (
            <p className="small muted">No sales or expenses recorded yet. The chart fills as you record real transactions.</p>
          ) : (
            <TrendChart
              data={series.map((s) => ({ label: s.label, sales: Number(s.sales), expenses: Number(s.expenses) }))}
              series={[{ key: 'sales', name: 'Sales', color: '#2f7bff' }, { key: 'expenses', name: 'Expenses', color: '#8b5cf6' }]}
            />
          )}
        </div>

        <div className="card">
          <div className="card-title"><h3>Plan usage</h3><Link to="/app/billing" className="tiny link">Upgrade</Link></div>
          <div className="col" style={{ gap: 14 }}>
            {[
              ['Customers', usage.customers, limits.customers],
              ['Products', usage.products, limits.products],
              ['Invoices this month', usage.invoices_month, limits.invoices_month],
              ['AI questions this month', usage.ai_month, limits.ai_monthly],
              ['Team members', usage.members, limits.members],
            ].map(([label, used, max]) => (
              <div key={label}>
                <div className="row between small">
                  <span>{label}</span>
                  <span className="muted">{number(used)} / {number(max)}</span>
                </div>
                <Progress value={used} max={max} tone={used / Math.max(max, 1) > 0.85 ? 'amber' : 'blue'} />
              </div>
            ))}
          </div>
          <p className="tiny muted mt">Limits are enforced by the server when you create records.</p>
        </div>
      </div>

      <div className="grid three">
        {actions.map((a) => (
          <Link key={a.to} to={a.to} className="card row" style={{ gap: 12 }}>
            <span className="div-icon" style={{ width: 38, height: 38 }}><Icon name={a.icon} size={18} /></span>
            <div>
              <strong className="small">{a.label}</strong>
              <div className="tiny muted">Open module</div>
            </div>
            <Icon name="arrowRight" size={15} className="muted" style={{ marginLeft: 'auto' }} />
          </Link>
        ))}
      </div>

      <div className="grid two">
        <div className="card">
          <div className="card-title"><h3>Recent records</h3></div>
          {recent.length === 0 ? (
            <p className="small muted">Nothing recorded yet. Sales and expenses you add will show here.</p>
          ) : (
            <div className="col" style={{ gap: 0 }}>
              {recent.map((r) => (
                <div key={`${r.kind}-${r.id}`} className="row between" style={{ padding: '10px 0', borderBottom: '1px solid var(--line)' }}>
                  <div className="row" style={{ gap: 10 }}>
                    <Icon name={r.kind === 'sale' ? 'receipt' : 'wallet'} size={16} />
                    <div>
                      <div className="small">{r.label || (r.kind === 'sale' ? 'Sale' : 'Expense')}</div>
                      <div className="tiny muted">{relative(r.created_at)}</div>
                    </div>
                  </div>
                  <span className="small">{money(r.amount, company?.currency)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-title"><h3>Needs attention</h3></div>
          <div className="col" style={{ gap: 10 }}>
            <div className="row between small"><span>Open invoices</span><strong>{counts.open_invoices}</strong></div>
            <div className="row between small"><span>Open deliveries</span><strong>{counts.open_deliveries}</strong></div>
            <div className="row between small"><span>Upcoming appointments</span><strong>{counts.upcoming_appointments}</strong></div>
            <div className="row between small"><span>Active projects</span><strong>{counts.active_projects}</strong></div>
            <div className="row between small"><span>Low stock items</span><strong>{counts.low_stock}</strong></div>
          </div>
          {lowStock.length > 0 && (
            <>
              <hr />
              <div className="tiny muted mb">Low stock</div>
              {lowStock.map((p) => (
                <div key={p.id} className="row between small" style={{ padding: '4px 0' }}>
                  <span className="truncate">{p.name}</span>
                  <span className="badge amber">{Number(p.stock_qty)} left</span>
                </div>
              ))}
            </>
          )}
        </div>
      </div>

      <AdSlot placement="home" compact />
    </div>
  );
}
