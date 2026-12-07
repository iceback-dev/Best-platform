import { useEffect, useState } from 'react';
import { get, post, patch, del, dateLabel } from '../../lib/api';
import { useToast, Modal, Spinner } from '../../lib/ui';
import { IconPlus, IconSearch, IconUsers, IconTrash } from '../../components/Icons';

const EMPTY = { name: '', phone: '', email: '', notes: '' };

export default function Customers() {
  const { ok, err } = useToast();
  const [rows, setRows] = useState(null);
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = () => get('/app/customers').then(setRows).catch((e) => { setRows([]); err(e.message); });
  useEffect(() => { load(); }, []);

  const openNew = () => { setEditing({ id: null }); setForm(EMPTY); setError(''); };
  const openEdit = (c) => { setEditing(c); setForm({ name: c.name, phone: c.phone || '', email: c.email || '', notes: c.notes || '' }); setError(''); };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (editing.id) await patch(`/app/customers/${editing.id}`, form);
      else await post('/app/customers', form);
      setEditing(null);
      await load();
      ok(editing.id ? 'Customer updated.' : 'Customer added.');
    } catch (e2) {
      setError(e2.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (c) => {
    if (!window.confirm(`Delete ${c.name}? This cannot be undone.`)) return;
    try { await del(`/app/customers/${c.id}`); await load(); ok('Customer deleted.'); } catch (e) { err(e.message); }
  };

  const filtered = (rows || []).filter((c) => !query.trim() || `${c.name} ${c.phone || ''} ${c.email || ''}`.toLowerCase().includes(query.toLowerCase()));

  return (
    <>
      <div className="row-between" style={{ flexWrap: 'wrap', gap: '0.8rem' }}>
        <div>
          <span className="eyebrow">Business Cloud</span>
          <h1 style={{ fontSize: 'clamp(1.4rem, 2.4vw, 1.9rem)', marginTop: '0.3rem' }}>Customers</h1>
          <p className="small muted">Everyone who buys from you, in one list.</p>
        </div>
        <button className="btn btn-primary" onClick={openNew}><IconPlus width="16" height="16" /> Add customer</button>
      </div>

      <div className="card" style={{ padding: '0.8rem' }}>
        <div className="search-box" style={{ maxWidth: 420 }}>
          <IconSearch />
          <input className="input" placeholder="Search by name, phone or email" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search customers" />
        </div>
      </div>

      {!rows ? <Spinner /> : filtered.length ? (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>Added</th><th className="td-right">Actions</th></tr></thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.id}>
                  <td>
                    <div style={{ fontWeight: 700 }}>{c.name}</div>
                    {c.notes ? <div className="tiny muted">{c.notes}</div> : null}
                  </td>
                  <td className="small mono">{c.phone || '—'}</td>
                  <td className="small muted">{c.email || '—'}</td>
                  <td className="small muted">{dateLabel(c.createdAt)}</td>
                  <td className="td-right">
                    <div className="row" style={{ justifyContent: 'flex-end', gap: '0.35rem' }}>
                      <button className="btn btn-ghost btn-sm" onClick={() => openEdit(c)}>Edit</button>
                      <button className="btn btn-ghost btn-sm" onClick={() => remove(c)} aria-label={`Delete ${c.name}`}><IconTrash width="14" height="14" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty">
          <IconUsers />
          <strong>{query ? 'No customers match that search.' : 'No customers yet.'}</strong>
          <span className="small">{query ? 'Try a different name or number.' : 'Add your first customer to start invoicing.'}</span>
          {!query ? <button className="btn btn-primary btn-sm" onClick={openNew}>Add customer</button> : null}
        </div>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit customer' : 'Add customer'}>
        <form className="stack" onSubmit={save}>
          {error ? <div className="form-error">{error}</div> : null}
          <label className="field">
            <span className="label">Name *</span>
            <input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
          <div className="grid grid-2" style={{ gap: '0.8rem' }}>
            <label className="field">
              <span className="label">Phone</span>
              <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+263…" />
            </label>
            <label className="field">
              <span className="label">Email</span>
              <input className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </label>
          </div>
          <label className="field">
            <span className="label">Notes</span>
            <textarea className="textarea" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Payment terms, preferences…" />
          </label>
          <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Saving…' : 'Save customer'}</button>
        </form>
      </Modal>
    </>
  );
}
