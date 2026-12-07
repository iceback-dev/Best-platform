import { useEffect, useState } from 'react';
import { get, post, patch, money, dateLabel } from '../../lib/api';
import { useToast, Modal, Spinner } from '../../lib/ui';
import { IconPlus, IconInvoice, IconTrash, IconCheck } from '../../components/Icons';

const TONE = { paid: 'badge-ok', sent: 'badge-blue', draft: '', overdue: 'badge-bad', cancelled: 'badge-warn' };
const NEXT = { draft: ['sent', 'Mark as sent'], sent: ['paid', 'Mark as paid'], overdue: ['paid', 'Mark as paid'] };

const EMPTY_ITEM = { description: '', qty: 1, unitPrice: '' };

export default function Invoices() {
  const { ok, err } = useToast();
  const [rows, setRows] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(null);
  const [form, setForm] = useState({ customerId: '', dueDate: '', notes: '', items: [{ ...EMPTY_ITEM }] });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = () => get('/app/invoices').then(setRows).catch((e) => { setRows([]); err(e.message); });
  useEffect(() => {
    load();
    get('/app/customers').then(setCustomers).catch(() => {});
  }, []);

  const subtotal = form.items.reduce((s, i) => s + (Number(i.qty) || 0) * (Number(i.unitPrice) || 0), 0);
  const tax = Math.round(subtotal * 0.15 * 100) / 100;

  const setItem = (idx, key, value) => setForm((f) => ({ ...f, items: f.items.map((it, i) => (i === idx ? { ...it, [key]: value } : it)) }));
  const addItem = () => setForm((f) => ({ ...f, items: [...f.items, { ...EMPTY_ITEM }] }));
  const removeItem = (idx) => setForm((f) => ({ ...f, items: f.items.filter((_, i) => i !== idx) }));

  const create = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await post('/app/invoices', form);
      setOpen(false);
      setForm({ customerId: '', dueDate: '', notes: '', items: [{ ...EMPTY_ITEM }] });
      await load();
      ok('Invoice created as a draft.');
    } catch (e2) {
      setError(e2.message);
    } finally {
      setBusy(false);
    }
  };

  const advance = async (inv) => {
    const next = NEXT[inv.status];
    if (!next) return;
    try { await patch(`/app/invoices/${inv.id}`, { status: next[0] }); await load(); ok(`Invoice ${inv.number} marked ${next[0]}.`); } catch (e) { err(e.message); }
  };

  return (
    <>
      <div className="row-between" style={{ flexWrap: 'wrap', gap: '0.8rem' }}>
        <div>
          <span className="eyebrow">Business Cloud</span>
          <h1 style={{ fontSize: 'clamp(1.4rem, 2.4vw, 1.9rem)', marginTop: '0.3rem' }}>Invoices</h1>
          <p className="small muted">Create, send and settle invoices. 15% VAT is added automatically.</p>
        </div>
        <button className="btn btn-primary" onClick={() => { setOpen(true); setError(''); }}><IconPlus width="16" height="16" /> New invoice</button>
      </div>

      {!rows ? <Spinner /> : rows.length ? (
        <div className="stack" style={{ gap: '0.7rem' }}>
          {rows.map((inv) => (
            <div key={inv.id} className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <div className="row-between" style={{ padding: '0.9rem 1.1rem', gap: '0.8rem', flexWrap: 'wrap' }}>
                <div className="row" style={{ gap: '0.9rem', flexWrap: 'wrap' }}>
                  <strong className="mono small">{inv.number}</strong>
                  <span className={`badge ${TONE[inv.status] || ''}`}>{inv.status}</span>
                  <span className="small muted">{inv.customer || 'No customer'}</span>
                  <span className="tiny muted">{dateLabel(inv.issueDate)}</span>
                </div>
                <div className="row" style={{ gap: '0.5rem' }}>
                  <strong>{money(inv.total)}</strong>
                  {NEXT[inv.status] ? (
                    <button className="btn btn-ghost btn-sm" onClick={() => advance(inv)}><IconCheck width="14" height="14" /> {NEXT[inv.status][1]}</button>
                  ) : null}
                  <button className="btn btn-ghost btn-sm" onClick={() => setExpanded(expanded === inv.id ? null : inv.id)}>
                    {expanded === inv.id ? 'Hide' : 'View'}
                  </button>
                </div>
              </div>
              {expanded === inv.id ? (
                <div style={{ borderTop: '1px solid var(--border)' }}>
                  <div className="table-wrap" style={{ border: 0, borderRadius: 0 }}>
                    <table>
                      <thead><tr><th>Description</th><th className="td-right">Qty</th><th className="td-right">Unit</th><th className="td-right">Line total</th></tr></thead>
                      <tbody>
                        {inv.items.map((it, i) => (
                          <tr key={i}>
                            <td className="small">{it.description}</td>
                            <td className="td-right mono small">{it.qty}</td>
                            <td className="td-right mono small">{money(it.unitPrice)}</td>
                            <td className="td-right mono small">{money(it.lineTotal)}</td>
                          </tr>
                        ))}
                        <tr><td colSpan={3} className="td-right small muted">Subtotal</td><td className="td-right mono small">{money(inv.subtotal)}</td></tr>
                        <tr><td colSpan={3} className="td-right small muted">VAT (15%)</td><td className="td-right mono small">{money(inv.tax)}</td></tr>
                        <tr><td colSpan={3} className="td-right" style={{ fontWeight: 700 }}>Total</td><td className="td-right mono" style={{ fontWeight: 700 }}>{money(inv.total)}</td></tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      ) : (
        <div className="empty">
          <IconInvoice />
          <strong>No invoices yet.</strong>
          <span className="small">Create your first invoice — ICEBACK calculates the totals.</span>
          <button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}>New invoice</button>
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="New invoice">
        <form className="stack" onSubmit={create}>
          {error ? <div className="form-error">{error}</div> : null}
          <div className="grid grid-2" style={{ gap: '0.8rem' }}>
            <label className="field">
              <span className="label">Customer</span>
              <select className="select" value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })}>
                <option value="">Walk-in / no customer</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <label className="field">
              <span className="label">Due date</span>
              <input className="input" type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
            </label>
          </div>

          <div className="stack" style={{ gap: '0.6rem' }}>
            <span className="label">Line items</span>
            {form.items.map((it, idx) => (
              <div key={idx} className="row" style={{ gap: '0.4rem', alignItems: 'flex-end' }}>
                <label className="field" style={{ flex: 1 }}>
                  <input className="input" placeholder="Description" value={it.description} onChange={(e) => setItem(idx, 'description', e.target.value)} required />
                </label>
                <input className="input" style={{ width: 70 }} type="number" min="1" value={it.qty} onChange={(e) => setItem(idx, 'qty', e.target.value)} aria-label="Quantity" />
                <input className="input" style={{ width: 100 }} type="number" step="0.01" min="0" placeholder="Price" value={it.unitPrice} onChange={(e) => setItem(idx, 'unitPrice', e.target.value)} aria-label="Unit price" required />
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => removeItem(idx)} disabled={form.items.length === 1} aria-label="Remove line"><IconTrash width="14" height="14" /></button>
              </div>
            ))}
            <button type="button" className="btn btn-ghost btn-sm" onClick={addItem} style={{ alignSelf: 'flex-start' }}><IconPlus width="14" height="14" /> Add line</button>
          </div>

          <label className="field">
            <span className="label">Notes</span>
            <textarea className="textarea" style={{ minHeight: 70 }} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Payment instructions…" />
          </label>

          <div className="card" style={{ background: 'var(--surface)', padding: '0.8rem' }}>
            <div className="row-between small"><span className="muted">Subtotal</span><span className="mono">{money(subtotal)}</span></div>
            <div className="row-between small"><span className="muted">VAT 15%</span><span className="mono">{money(tax)}</span></div>
            <div className="row-between" style={{ marginTop: 4 }}><strong>Total</strong><strong className="mono">{money(subtotal + tax)}</strong></div>
          </div>

          <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Creating…' : 'Create invoice'}</button>
        </form>
      </Modal>
    </>
  );
}
