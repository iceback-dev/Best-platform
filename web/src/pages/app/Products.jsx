import { useEffect, useState } from 'react';
import { get, post, patch, del, money } from '../../lib/api';
import { useToast, Modal, Spinner } from '../../lib/ui';
import { IconPlus, IconSearch, IconBox, IconTrash } from '../../components/Icons';

const EMPTY = { name: '', sku: '', category: '', price: '', cost: '', stock: '', lowStock: 5, unit: 'pcs' };

export default function Products() {
  const { ok, err } = useToast();
  const [rows, setRows] = useState(null);
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = () => get('/app/products').then(setRows).catch((e) => { setRows([]); err(e.message); });
  useEffect(() => { load(); }, []);

  const openNew = () => { setEditing({ id: null }); setForm(EMPTY); setError(''); };
  const openEdit = (p) => {
    setEditing(p);
    setForm({ name: p.name, sku: p.sku || '', category: p.category || '', price: p.price, cost: p.cost, stock: p.stock, lowStock: p.lowStock, unit: p.unit || 'pcs' });
    setError('');
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (editing.id) await patch(`/app/products/${editing.id}`, form);
      else await post('/app/products', form);
      setEditing(null);
      await load();
      ok(editing.id ? 'Product updated.' : 'Product added.');
    } catch (e2) {
      setError(e2.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (p) => {
    if (!window.confirm(`Delete ${p.name}?`)) return;
    try { await del(`/app/products/${p.id}`); await load(); ok('Product deleted.'); } catch (e) { err(e.message); }
  };

  const filtered = (rows || []).filter((p) => !query.trim() || `${p.name} ${p.sku || ''} ${p.category || ''}`.toLowerCase().includes(query.toLowerCase()));
  const stockValue = (rows || []).reduce((s, p) => s + p.cost * p.stock, 0);

  return (
    <>
      <div className="row-between" style={{ flexWrap: 'wrap', gap: '0.8rem' }}>
        <div>
          <span className="eyebrow">Business Cloud</span>
          <h1 style={{ fontSize: 'clamp(1.4rem, 2.4vw, 1.9rem)', marginTop: '0.3rem' }}>Products &amp; stock</h1>
          <p className="small muted">What you sell, what it costs, and what is left.</p>
        </div>
        <button className="btn btn-primary" onClick={openNew}><IconPlus width="16" height="16" /> Add product</button>
      </div>

      <div className="grid grid-3">
        <div className="card kpi"><span className="kpi-label">Products</span><span className="kpi-value">{rows ? rows.length : '—'}</span></div>
        <div className="card kpi"><span className="kpi-label">Stock value at cost</span><span className="kpi-value">{rows ? money(stockValue) : '—'}</span></div>
        <div className="card kpi"><span className="kpi-label">Low stock</span><span className="kpi-value">{rows ? rows.filter((p) => p.stock <= p.lowStock).length : '—'}</span></div>
      </div>

      <div className="card" style={{ padding: '0.8rem' }}>
        <div className="search-box" style={{ maxWidth: 420 }}>
          <IconSearch />
          <input className="input" placeholder="Search products or SKU" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search products" />
        </div>
      </div>

      {!rows ? <Spinner /> : filtered.length ? (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Product</th><th>Category</th><th className="td-right">Price</th><th className="td-right">Cost</th><th className="td-right">Stock</th><th className="td-right">Actions</th></tr></thead>
            <tbody>
              {filtered.map((p) => {
                const low = p.stock <= p.lowStock;
                return (
                  <tr key={p.id}>
                    <td>
                      <div style={{ fontWeight: 700 }}>{p.name}</div>
                      {p.sku ? <div className="tiny muted mono">{p.sku}</div> : null}
                    </td>
                    <td className="small muted">{p.category || '—'}</td>
                    <td className="td-right mono small">{money(p.price)}</td>
                    <td className="td-right mono small muted">{money(p.cost)}</td>
                    <td className="td-right">
                      <span className={`badge ${p.stock === 0 ? 'badge-bad' : low ? 'badge-warn' : 'badge-ok'}`}>{p.stock} {p.unit}</span>
                    </td>
                    <td className="td-right">
                      <div className="row" style={{ justifyContent: 'flex-end', gap: '0.35rem' }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => openEdit(p)}>Edit</button>
                        <button className="btn btn-ghost btn-sm" onClick={() => remove(p)} aria-label={`Delete ${p.name}`}><IconTrash width="14" height="14" /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty">
          <IconBox />
          <strong>{query ? 'No products match that search.' : 'No products yet.'}</strong>
          <span className="small">{query ? 'Try another name or SKU.' : 'Add what you sell to track stock and profit.'}</span>
          {!query ? <button className="btn btn-primary btn-sm" onClick={openNew}>Add product</button> : null}
        </div>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit product' : 'Add product'}>
        <form className="stack" onSubmit={save}>
          {error ? <div className="form-error">{error}</div> : null}
          <label className="field"><span className="label">Name *</span><input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <div className="grid grid-2" style={{ gap: '0.8rem' }}>
            <label className="field"><span className="label">SKU</span><input className="input" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} /></label>
            <label className="field"><span className="label">Category</span><input className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></label>
          </div>
          <div className="grid grid-2" style={{ gap: '0.8rem' }}>
            <label className="field"><span className="label">Selling price</span><input className="input" type="number" step="0.01" min="0" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></label>
            <label className="field"><span className="label">Cost price</span><input className="input" type="number" step="0.01" min="0" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} /></label>
          </div>
          <div className="grid grid-3" style={{ gap: '0.8rem' }}>
            <label className="field"><span className="label">Stock</span><input className="input" type="number" min="0" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} /></label>
            <label className="field"><span className="label">Low-stock level</span><input className="input" type="number" min="0" value={form.lowStock} onChange={(e) => setForm({ ...form, lowStock: e.target.value })} /></label>
            <label className="field"><span className="label">Unit</span><input className="input" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} /></label>
          </div>
          <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Saving…' : 'Save product'}</button>
        </form>
      </Modal>
    </>
  );
}
