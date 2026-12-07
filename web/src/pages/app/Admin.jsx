import { useCallback, useEffect, useState } from 'react';
import { get, patch, money, dateLabel } from '../../lib/api';
import { useToast, Spinner } from '../../lib/ui';
import { IconShield, IconCheck, IconClose, IconRefresh } from '../../components/Icons';
import AdminGrowth from './AdminGrowth';

const TABS = [
  ['overview', 'Overview'], ['growth', 'Trust & ads'], ['users', 'Users'], ['listings', 'Listings'],
  ['orders', 'Orders'], ['tickets', 'Support'], ['plans', 'Plans & limits'], ['audit', 'Audit log'],
];

export default function Admin() {
  const { ok, err } = useToast();
  const [tab, setTab] = useState('overview');
  const [data, setData] = useState({});
  const [busy, setBusy] = useState('');

  const load = useCallback(async (which) => {
    const path = {
      overview: '/admin/overview', users: '/admin/users', listings: '/admin/listings',
      orders: '/admin/orders', tickets: '/admin/tickets', plans: '/admin/plans', audit: '/admin/audit',
    }[which];
    if (!path) return;
    try {
      const res = await get(path);
      setData((d) => ({ ...d, [which]: res }));
    } catch (e) {
      err(e.message);
    }
  }, [err]);

  useEffect(() => { load(tab); }, [tab, load]);

  const act = async (key, fn, message) => {
    setBusy(key);
    try {
      await fn();
      await load(tab);
      ok(message);
    } catch (e) {
      err(e.message);
    } finally {
      setBusy('');
    }
  };

  const setRole = (u, role) => act(`role-${u.id}`, () => patch(`/admin/users/${u.id}/role`, { role }), `${u.name} is now ${role}.`);
  const setListing = (l, status) => act(`list-${l.id}`, () => patch(`/admin/listings/${l.id}`, { status }), `Listing ${status}.`);
  const setOrder = (o, status) => act(`ord-${o.id}`, () => patch(`/admin/orders/${o.id}`, { status }), `Order ${o.reference} → ${status.replace('_', ' ')}.`);
  const closeTicket = (t) => act(`tick-${t.id}`, () => patch(`/admin/tickets/${t.id}`, { status: 'closed' }), 'Ticket closed.');

  return (
    <>
      <div className="row-between" style={{ flexWrap: 'wrap', gap: '0.8rem' }}>
        <div>
          <span className="eyebrow">Administration</span>
          <h1 style={{ fontSize: 'clamp(1.4rem, 2.4vw, 1.9rem)', marginTop: '0.3rem' }}>ICEBACK Super Admin</h1>
          <p className="small muted">Platform-wide controls. Every action here is written to the audit log.</p>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => load(tab)}><IconRefresh width="15" height="15" /> Refresh</button>
      </div>

      <div className="chip-row">
        {TABS.map(([key, label]) => (
          <button key={key} className={`chip${tab === key ? ' active' : ''}`} onClick={() => setTab(key)}>{label}</button>
        ))}
      </div>

      {tab === 'overview' ? (
        !data.overview ? <Spinner /> : (
          <div className="grid grid-4">
            {[
              ['Users', data.overview.users], ['Companies', data.overview.companies],
              ['Active listings', data.overview.listings], ['Awaiting review', data.overview.pendingListings],
              ['Orders', data.overview.orders], ['Confirmed revenue', money(data.overview.revenue)],
              ['Active subscriptions', data.overview.subscriptions], ['AI questions', data.overview.aiMessages],
              ['Open tickets', data.overview.openTickets], ['Payments pending', data.overview.pendingPayments],
              ['Verifications pending', data.overview.pendingVerifications], ['Ads pending review', data.overview.pendingAds],
              ['Ad payments pending', data.overview.pendingAdPayments], ['Open reports', data.overview.reports],
            ].map(([label, value]) => (
              <div key={label} className="card kpi"><span className="kpi-label">{label}</span><span className="kpi-value">{value}</span></div>
            ))}
          </div>
        )
      ) : null}

      {tab === 'growth' ? <AdminGrowth /> : null}

      {tab === 'users' ? (
        !data.users ? <Spinner /> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Name</th><th>Email</th><th>Company</th><th>Role</th><th>Joined</th><th className="td-right">Action</th></tr></thead>
              <tbody>
                {data.users.map((u) => (
                  <tr key={u.id}>
                    <td style={{ fontWeight: 700 }}>{u.name}</td>
                    <td className="small muted">{u.email}</td>
                    <td className="small muted">{u.company || '—'}</td>
                    <td><span className={`badge ${u.role === 'admin' ? 'badge-violet' : ''}`}>{u.role}</span></td>
                    <td className="small muted">{dateLabel(u.createdAt)}</td>
                    <td className="td-right">
                      <button className="btn btn-ghost btn-sm" disabled={busy === `role-${u.id}`} onClick={() => setRole(u, u.role === 'admin' ? 'user' : 'admin')}>
                        Make {u.role === 'admin' ? 'member' : 'admin'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : null}

      {tab === 'listings' ? (
        !data.listings ? <Spinner /> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Listing</th><th>Seller</th><th className="td-right">Price</th><th>Status</th><th className="td-right">Actions</th></tr></thead>
              <tbody>
                {data.listings.map((l) => (
                  <tr key={l.id}>
                    <td><div style={{ fontWeight: 700 }}>{l.title}</div><div className="tiny muted">{l.category}</div></td>
                    <td className="small muted">{l.seller}</td>
                    <td className="td-right mono small">{money(l.price)}</td>
                    <td><span className={`badge ${l.status === 'active' ? 'badge-ok' : l.status === 'pending' ? 'badge-warn' : 'badge-bad'}`}>{l.status}</span></td>
                    <td className="td-right">
                      <div className="row" style={{ justifyContent: 'flex-end', gap: '0.3rem' }}>
                        {l.status !== 'active' ? <button className="btn btn-ghost btn-sm" disabled={busy === `list-${l.id}`} onClick={() => setListing(l, 'active')}><IconCheck width="13" height="13" /> Approve</button> : null}
                        {l.status !== 'rejected' ? <button className="btn btn-ghost btn-sm" disabled={busy === `list-${l.id}`} onClick={() => setListing(l, 'rejected')}><IconClose width="13" height="13" /> Reject</button> : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : null}

      {tab === 'orders' ? (
        !data.orders ? <Spinner /> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Reference</th><th>Buyer</th><th>Items</th><th className="td-right">Total</th><th>Status</th><th className="td-right">Set status</th></tr></thead>
              <tbody>
                {data.orders.map((o) => (
                  <tr key={o.id}>
                    <td className="mono small">{o.reference}</td>
                    <td className="small">{o.buyer}</td>
                    <td className="small muted">{o.items.map((i) => `${i.qty}× ${i.title}`).join(', ')}</td>
                    <td className="td-right mono small">{money(o.total)}</td>
                    <td><span className="badge">{String(o.status).replace('_', ' ')}</span></td>
                    <td className="td-right">
                      <select className="select" style={{ width: 150, padding: '0.35rem 0.6rem', fontSize: '0.8rem' }} value={o.status} onChange={(e) => setOrder(o, e.target.value)} disabled={busy === `ord-${o.id}`}>
                        {['awaiting_payment', 'paid', 'processing', 'shipped', 'completed', 'cancelled'].map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
                {!data.orders.length ? <tr><td colSpan={6} className="muted small">No orders yet.</td></tr> : null}
              </tbody>
            </table>
          </div>
        )
      ) : null}

      {tab === 'tickets' ? (
        !data.tickets ? <Spinner /> : (
          <div className="stack" style={{ gap: '0.7rem' }}>
            {data.tickets.map((t) => (
              <div key={t.id} className="card">
                <div className="row-between" style={{ flexWrap: 'wrap', gap: '0.6rem' }}>
                  <div>
                    <div className="row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
                      <strong>{t.subject}</strong>
                      <span className={`badge ${t.status === 'open' ? 'badge-warn' : 'badge-ok'}`}>{t.status}</span>
                    </div>
                    <div className="tiny muted">{t.name} · {t.email} · {dateLabel(t.created_at)}</div>
                  </div>
                  {t.status === 'open' ? <button className="btn btn-ghost btn-sm" onClick={() => closeTicket(t)} disabled={busy === `tick-${t.id}`}>Close</button> : null}
                </div>
                <p className="small muted" style={{ marginTop: '0.5rem' }}>{t.message}</p>
              </div>
            ))}
            {!data.tickets.length ? <div className="empty">No support tickets.</div> : null}
          </div>
        )
      ) : null}

      {tab === 'plans' ? (
        !data.plans ? <Spinner /> : (
          <div className="grid grid-2">
            {data.plans.map((p) => (
              <form
                key={p.code}
                className="card stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  const fd = new FormData(e.currentTarget);
                  act(`plan-${p.code}`, () => patch(`/admin/plans/${p.code}`, {
                    priceMonth: Number(fd.get('priceMonth')),
                    priceYear: Number(fd.get('priceYear')),
                    limits: {
                      customers: Number(fd.get('customers')),
                      products: Number(fd.get('products')),
                      ai_month: Number(fd.get('ai_month')),
                    },
                  }), `${p.name} updated.`);
                }}
              >
                <div className="row-between"><strong>{p.name}</strong><span className="badge">{p.code}</span></div>
                <div className="grid grid-2" style={{ gap: '0.6rem' }}>
                  <label className="field"><span className="label">Monthly price</span><input className="input" name="priceMonth" type="number" step="0.01" defaultValue={p.price_month} /></label>
                  <label className="field"><span className="label">Yearly price</span><input className="input" name="priceYear" type="number" step="0.01" defaultValue={p.price_year} /></label>
                </div>
                <div className="grid grid-3" style={{ gap: '0.6rem' }}>
                  <label className="field"><span className="label">Customers</span><input className="input" name="customers" type="number" defaultValue={p.limits.customers} /></label>
                  <label className="field"><span className="label">Products</span><input className="input" name="products" type="number" defaultValue={p.limits.products} /></label>
                  <label className="field"><span className="label">AI / month</span><input className="input" name="ai_month" type="number" defaultValue={p.limits.ai_month} /></label>
                </div>
                <button className="btn btn-ghost btn-block btn-sm" disabled={busy === `plan-${p.code}`}>Save {p.name}</button>
              </form>
            ))}
          </div>
        )
      ) : null}

      {tab === 'audit' ? (
        !data.audit ? <Spinner /> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>When</th><th>Actor</th><th>Action</th><th>Entity</th><th>Detail</th></tr></thead>
              <tbody>
                {data.audit.map((a) => (
                  <tr key={a.id}>
                    <td className="small muted">{dateLabel(a.created_at)}</td>
                    <td className="small">{a.actor || 'system'}</td>
                    <td className="small mono">{a.action}</td>
                    <td className="small muted">{a.entity}{a.entity_id ? ` #${a.entity_id}` : ''}</td>
                    <td className="tiny muted mono" style={{ maxWidth: 240, overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.meta || '—'}</td>
                  </tr>
                ))}
                {!data.audit.length ? <tr><td colSpan={5} className="muted small">No audit entries.</td></tr> : null}
              </tbody>
            </table>
          </div>
        )
      ) : null}

      <div className="notice notice-info">
        <IconShield width="18" height="18" style={{ flex: 'none', marginTop: 2 }} />
        <span className="small">Administrator routes are protected by a server-side role check — hiding the menu is never the only guard.</span>
      </div>
    </>
  );
}
