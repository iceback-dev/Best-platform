import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { useToast } from '../lib/toast';
import { date, money } from '../lib/format';
import { Badge, Empty, ErrorBox, Field, LoadingBlock, Modal, PageHead } from './UI';
import Icon from './Icon';

export function useOptions(endpoint, labelKey = 'name') {
  const [options, setOptions] = useState([]);
  useEffect(() => {
    if (!endpoint) return;
    api(endpoint).then((d) => {
      setOptions((d.items || []).map((row) => ({
        value: String(row.id),
        label: row[labelKey] || `#${row.id}`,
        price: row.price,
        kind: row.kind,
      })));
    }).catch(() => {});
  }, [endpoint, labelKey]);
  return options;
}

function emptyLine() {
  return { description: '', qty: 1, unit_price: '' };
}

export default function LineDocPage({
  endpoint, title, subtitle, createLabel, statuses, withTax = false,
  dateField = 'issue_date', dateLabel = 'Issue date', secondaryDateField, secondaryDateLabel,
  emptyIcon = 'file', numberKey = 'number', customersEndpoint = '/business/customers',
  productsEndpoint = '/business/products', statusFilter = true,
}) {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [detail, setDetail] = useState(null);
  const [form, setForm] = useState({});
  const [lines, setLines] = useState([emptyLine()]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);
  const [tick, setTick] = useState(0);
  const [status, setStatus] = useState('');

  const customers = useOptions(customersEndpoint);
  const products = useOptions(productsEndpoint);

  useEffect(() => {
    setLoading(true);
    api(`${endpoint}${status ? `?status=${status}` : ''}`)
      .then((d) => setItems(d.items || []))
      .catch(setError)
      .finally(() => setLoading(false));
  }, [endpoint, tick, status]);

  const subtotal = useMemo(
    () => lines.reduce((sum, l) => sum + (Number(l.qty) || 0) * (Number(l.unit_price) || 0), 0),
    [lines]
  );
  const tax = Number(form.tax) || 0;
  const total = Math.round((subtotal + tax) * 100) / 100;

  const startCreate = () => {
    setEditing(null);
    setForm({ status: statuses[0], tax: '', notes: '', customer_id: '', [dateField]: new Date().toISOString().slice(0, 10) });
    setLines([emptyLine()]);
    setFormError(null);
    setOpen(true);
  };

  const startEdit = async (row) => {
    try {
      const data = await api(`${endpoint}/${row.id}`);
      setEditing(data.item);
      setForm({
        status: data.item.status,
        tax: data.item.tax ?? '',
        notes: data.item.notes || '',
        customer_id: data.item.customer_id ? String(data.item.customer_id) : '',
        [dateField]: data.item[dateField] ? String(data.item[dateField]).slice(0, 10) : '',
        ...(secondaryDateField ? { [secondaryDateField]: data.item[secondaryDateField] ? String(data.item[secondaryDateField]).slice(0, 10) : '' } : {}),
      });
      setLines((data.items || []).map((i) => ({ description: i.description, qty: Number(i.qty), unit_price: Number(i.unit_price) })));
      setFormError(null);
      setOpen(true);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const body = {
        ...form,
        customer_id: form.customer_id || null,
        items: lines.map((l) => ({ description: l.description, qty: Number(l.qty), unit_price: Number(l.unit_price) })),
      };
      if (withTax) body.tax = Number(form.tax) || 0;
      if (editing) await api(`${endpoint}/${editing.id}`, { method: 'PATCH', body });
      else await api(endpoint, { method: 'POST', body });
      setOpen(false);
      setTick((t) => t + 1);
      toast.success(editing ? 'Document updated.' : 'Document created.');
    } catch (err) {
      setFormError(err);
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (row, next) => {
    try {
      await api(`${endpoint}/${row.id}`, { method: 'PATCH', body: { status: next } });
      setTick((t) => t + 1);
      setDetail(null);
      toast.success('Status updated.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const remove = async (row) => {
    if (!window.confirm('Delete this document? This cannot be undone.')) return;
    try {
      await api(`${endpoint}/${row.id}`, { method: 'DELETE' });
      setTick((t) => t + 1);
      setDetail(null);
      toast.success('Deleted.');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const openDetail = async (row) => {
    try {
      const data = await api(`${endpoint}/${row.id}`);
      setDetail(data);
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div>
      <PageHead
        title={title}
        subtitle={subtitle}
        actions={<button className="btn btn-primary" onClick={startCreate}><Icon name="plus" size={16} /> {createLabel}</button>}
      />

      {statusFilter && (
        <div className="row wrap mb">
          <select className="select" style={{ width: 190 }} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {statuses.map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
          </select>
          <span className="muted small">{items.length} document(s)</span>
        </div>
      )}

      {error ? <ErrorBox error={error} onRetry={() => setTick((t) => t + 1)} /> : loading ? <LoadingBlock /> : items.length === 0 ? (
        <div className="card">
          <Empty
            icon={emptyIcon}
            title={`No ${title.toLowerCase()} yet`}
            text="Documents you create are stored in this workspace and only visible to its members."
            action={<button className="btn btn-primary btn-sm" onClick={startCreate}><Icon name="plus" size={14} /> {createLabel}</button>}
          />
        </div>
      ) : (
        <div className="card tight">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>{numberKey === 'reference' ? 'Reference' : 'Number'}</th>
                  <th>Customer</th>
                  <th>{dateLabel}</th>
                  <th className="right">Total</th>
                  <th>Status</th>
                  <th className="right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((row) => (
                  <tr key={row.id}>
                    <td><button className="btn btn-ghost btn-sm" onClick={() => openDetail(row)}>{row[numberKey] || `#${row.id}`}</button></td>
                    <td>{row.customer_name || <span className="muted">Walk-in</span>}</td>
                    <td className="muted">{date(row[dateField])}</td>
                    <td className="num">{money(row.total)}</td>
                    <td><Badge>{row.status}</Badge></td>
                    <td>
                      <div className="actions">
                        <button className="btn btn-sm" onClick={() => startEdit(row)} aria-label="Edit"><Icon name="edit" size={14} /></button>
                        <button className="btn btn-sm btn-danger" onClick={() => remove(row)} aria-label="Delete"><Icon name="trash" size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={open}
        wide
        title={editing ? `Edit ${editing[numberKey] || title.replace(/s$/, '')}` : createLabel}
        onClose={() => setOpen(false)}
        footer={(
          <>
            <button className="btn btn-ghost" type="button" onClick={() => setOpen(false)}>Cancel</button>
            <button className="btn btn-primary" type="submit" form="line-doc-form" disabled={saving}>
              {saving ? 'Saving…' : editing ? 'Save changes' : 'Create'}
            </button>
          </>
        )}
      >
        <form id="line-doc-form" onSubmit={save}>
          {formError && <div className="alert error mb">{formError.message}</div>}
          <div className="form-grid">
            <Field label="Customer">
              <select className="select" value={form.customer_id || ''} onChange={(e) => setForm({ ...form, customer_id: e.target.value })}>
                <option value="">Walk-in customer</option>
                {customers.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </Field>
            <Field label={dateLabel}>
              <input className="input" type="date" value={form[dateField] || ''} onChange={(e) => setForm({ ...form, [dateField]: e.target.value })} />
            </Field>
            {secondaryDateField && (
              <Field label={secondaryDateLabel}>
                <input className="input" type="date" value={form[secondaryDateField] || ''} onChange={(e) => setForm({ ...form, [secondaryDateField]: e.target.value })} />
              </Field>
            )}
            <Field label="Status">
              <select className="select" value={form.status || ''} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {statuses.map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}
              </select>
            </Field>
          </div>

          <div className="row between mt-lg mb">
            <strong className="small">Line items</strong>
            <button type="button" className="btn btn-sm" onClick={() => setLines((l) => [...l, emptyLine()])}><Icon name="plus" size={14} /> Add line</button>
          </div>

          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Description</th><th style={{ width: 90 }}>Qty</th><th style={{ width: 130 }}>Unit price</th><th className="right" style={{ width: 110 }}>Line total</th><th /></tr></thead>
              <tbody>
                {lines.map((line, index) => (
                  <tr key={index}>
                    <td>
                      <input
                        className="input"
                        list="product-options"
                        placeholder="What was sold?"
                        value={line.description}
                        onChange={(e) => {
                          const value = e.target.value;
                          const match = products.find((p) => p.label === value);
                          setLines((current) => current.map((l, i) => (i === index ? {
                            ...l,
                            description: value,
                            unit_price: match && !l.unit_price ? match.price : l.unit_price,
                          } : l)));
                        }}
                      />
                    </td>
                    <td><input className="input" type="number" min="0.01" step="0.01" value={line.qty} onChange={(e) => setLines((c) => c.map((l, i) => (i === index ? { ...l, qty: e.target.value } : l)))} /></td>
                    <td><input className="input" type="number" min="0" step="0.01" value={line.unit_price} onChange={(e) => setLines((c) => c.map((l, i) => (i === index ? { ...l, unit_price: e.target.value } : l)))} /></td>
                    <td className="num">{money((Number(line.qty) || 0) * (Number(line.unit_price) || 0))}</td>
                    <td>
                      <button type="button" className="btn btn-sm btn-ghost" onClick={() => setLines((c) => c.filter((_, i) => i !== index))} disabled={lines.length === 1} aria-label="Remove line">
                        <Icon name="trash" size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <datalist id="product-options">
            {products.map((p) => <option key={p.value} value={p.label} />)}
          </datalist>

          <div className="form-grid mt">
            {withTax && (
              <Field label="Tax amount" hint="Enter the tax amount, not a percentage.">
                <input className="input" type="number" min="0" step="0.01" value={form.tax ?? ''} onChange={(e) => setForm({ ...form, tax: e.target.value })} />
              </Field>
            )}
            <Field label="Notes" className="full">
              <textarea className="textarea" rows={2} value={form.notes || ''} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </Field>
          </div>

          <div className="row between mt" style={{ justifyContent: 'flex-end', gap: 24 }}>
            <span className="small muted">Subtotal</span><strong>{money(subtotal)}</strong>
          </div>
          {withTax && <div className="row between small muted" style={{ justifyContent: 'flex-end', gap: 24 }}><span>Tax</span><span>{money(tax)}</span></div>}
          <div className="row between" style={{ justifyContent: 'flex-end', gap: 24 }}><span className="small muted">Total</span><strong>{money(total)}</strong></div>
        </form>
      </Modal>

      <Modal open={!!detail} wide title={detail ? `${title.replace(/s$/, '')} ${detail.item[numberKey] || ''}` : ''} onClose={() => setDetail(null)}>
        {detail && (
          <>
            <div className="row between wrap mb">
              <div>
                <div className="small muted">Customer</div>
                <div>{detail.item.customer_name || 'Walk-in'}</div>
              </div>
              <Badge>{detail.item.status}</Badge>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Description</th><th className="right">Qty</th><th className="right">Unit price</th><th className="right">Total</th></tr></thead>
                <tbody>
                  {detail.items.map((i) => (
                    <tr key={i.id}>
                      <td>{i.description}</td>
                      <td className="num">{Number(i.qty)}</td>
                      <td className="num">{money(i.unit_price)}</td>
                      <td className="num">{money(Number(i.qty) * Number(i.unit_price))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="row between mt"><span className="muted small">Subtotal</span><span>{money(detail.item.subtotal)}</span></div>
            <div className="row between"><span className="muted small">Tax</span><span>{money(detail.item.tax)}</span></div>
            <div className="row between"><strong>Total</strong><strong>{money(detail.item.total)}</strong></div>
            <div className="row wrap mt-lg">
              {statuses.map((s) => (
                <button key={s} className={`chip ${detail.item.status === s ? 'active' : ''}`} onClick={() => changeStatus(detail.item, s)}>
                  {s.replace(/_/g, ' ')}
                </button>
              ))}
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
