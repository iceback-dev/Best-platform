import { useEffect, useState } from 'react';
import { get, post, del, money, dateLabel } from '../../lib/api';
import { useToast, Modal, Spinner } from '../../lib/ui';
import { IconPlus, IconStore, IconTrash, IconShield } from '../../components/Icons';

const TONE = { active: 'badge-ok', pending: 'badge-warn', rejected: 'badge-bad' };
const ORDER_TONE = { awaiting_payment: 'badge-warn', paid: 'badge-ok', processing: 'badge-blue', shipped: 'badge-blue', completed: 'badge-ok', cancelled: 'badge-bad' };
const EMPTY = { title: '', category: 'phones', price: '', condition: 'new', description: '', stock: 1, location: '' };

export default function MyMarketplace() {
  const { ok, err } = useToast();
  const [listings, setListings] = useState(null);
  const [orders, setOrders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const [l, o] = await Promise.all([get('/marketplace/mine'), get('/orders')]);
      setListings(l);
      setOrders(o);
    } catch (e) {
      setListings([]);
      err(e.message);
    }
  };

  useEffect(() => {
    load();
    get('/categories').then(setCategories).catch(() => {});
  }, []);

  const create = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await post('/marketplace', form);
      setOpen(false);
      setForm(EMPTY);
      await load();
      ok(res.status === 'active' ? 'Listing published.' : 'Listing submitted for administrator review.');
    } catch (e2) {
      setError(e2.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id) => {
    if (!window.confirm('Remove this listing?')) return;
    try { await del(`/marketplace/${id}`); await load(); ok('Listing removed.'); } catch (e) { err(e.message); }
  };

  return (
    <>
      <div className="row-between" style={{ flexWrap: 'wrap', gap: '0.8rem' }}>
        <div>
          <span className="eyebrow">Marketplace</span>
          <h1 style={{ fontSize: 'clamp(1.4rem, 2.4vw, 1.9rem)', marginTop: '0.3rem' }}>My storefront</h1>
          <p className="small muted">Sell products or services. Every listing is reviewed before it goes live.</p>
        </div>
        <button className="btn btn-primary" onClick={() => { setOpen(true); setError(''); }}><IconPlus width="16" height="16" /> New listing</button>
      </div>

      {!listings ? <Spinner /> : listings.length ? (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Listing</th><th>Category</th><th className="td-right">Price</th><th className="td-right">Stock</th><th>Status</th><th /></tr></thead>
            <tbody>
              {listings.map((l) => (
                <tr key={l.id}>
                  <td><div style={{ fontWeight: 700 }}>{l.title}</div><div className="tiny muted">{l.location || 'Digital'} · added {dateLabel(l.createdAt)}</div></td>
                  <td className="small muted">{l.category}</td>
                  <td className="td-right mono small">{money(l.price)}</td>
                  <td className="td-right mono small">{l.stock}</td>
                  <td><span className={`badge ${TONE[l.status] || ''}`}>{l.status}</span></td>
                  <td className="td-right"><button className="btn btn-ghost btn-sm" onClick={() => remove(l.id)} aria-label={`Remove ${l.title}`}><IconTrash width="14" height="14" /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty">
          <IconStore />
          <strong>You have no listings yet.</strong>
          <span className="small">List a product or a service and reach buyers across the marketplace.</span>
          <button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}>Create listing</button>
        </div>
      )}

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '1rem 1.2rem' }} className="row-between">
          <strong>My orders</strong>
          <span className="badge">{orders.length}</span>
        </div>
        <div className="table-wrap" style={{ border: 0, borderTop: '1px solid var(--border)', borderRadius: 0 }}>
          <table>
            <thead><tr><th>Reference</th><th>Items</th><th>Date</th><th className="td-right">Total</th><th>Status</th></tr></thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="mono small">{o.reference}</td>
                  <td className="small muted">{o.items.map((i) => `${i.qty}× ${i.title}`).join(', ')}</td>
                  <td className="small muted">{dateLabel(o.created_at)}</td>
                  <td className="td-right mono small">{money(o.total)}</td>
                  <td><span className={`badge ${ORDER_TONE[o.status] || ''}`}>{String(o.status).replace('_', ' ')}</span></td>
                </tr>
              ))}
              {!orders.length ? <tr><td colSpan={5} className="muted small">No orders yet.</td></tr> : null}
            </tbody>
          </table>
        </div>
      </div>

      <div className="notice notice-info">
        <IconShield width="18" height="18" style={{ flex: 'none', marginTop: 2 }} />
        <span className="small">Payouts are released after a verified transaction. ICEBACK does not hold funds in escrow unless an authorised provider supports it.</span>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="New listing">
        <form className="stack" onSubmit={create}>
          {error ? <div className="form-error">{error}</div> : null}
          <label className="field"><span className="label">Title *</span><input className="input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Samsung Galaxy A15 128GB" /></label>
          <div className="grid grid-2" style={{ gap: '0.8rem' }}>
            <label className="field">
              <span className="label">Category *</span>
              <select className="select" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
              </select>
            </label>
            <label className="field"><span className="label">Price (USD) *</span><input className="input" type="number" step="0.01" min="0.01" required value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></label>
          </div>
          <div className="grid grid-3" style={{ gap: '0.8rem' }}>
            <label className="field">
              <span className="label">Condition</span>
              <select className="select" value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value })}>
                <option value="new">New</option><option value="used">Used</option>
              </select>
            </label>
            <label className="field"><span className="label">Stock</span><input className="input" type="number" min="1" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} /></label>
            <label className="field"><span className="label">Location</span><input className="input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Harare / Digital" /></label>
          </div>
          <label className="field"><span className="label">Description</span><textarea className="textarea" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Condition, what is included, delivery…" /></label>
          <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Submitting…' : 'Submit listing'}</button>
        </form>
      </Modal>
    </>
  );
}
