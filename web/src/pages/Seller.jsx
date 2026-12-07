import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useToast } from '../lib/toast';
import { date, money, number } from '../lib/format';
import { Badge, Empty, ErrorBox, Field, LoadingBlock, Modal, PageHead, Stat } from '../components/UI';
import Uploader from '../components/Uploader';
import Icon from '../components/Icon';

const EMPTY_LISTING = {
  title: '', description: '', price: '', currency: 'USD', stock: 0, kind: 'physical', category_id: '', images: [], status: 'active',
};

export default function Seller() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [categories, setCategories] = useState([]);
  const [listings, setListings] = useState([]);
  const [error, setError] = useState(null);
  const [tick, setTick] = useState(0);
  const [storeForm, setStoreForm] = useState({ name: '', description: '', logo_url: '' });
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_LISTING);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState(null);

  useEffect(() => {
    api('/marketplace/categories').then((d) => setCategories(d.items)).catch(() => {});
  }, []);

  useEffect(() => {
    setError(null);
    Promise.all([api('/marketplace/store/me'), api('/marketplace/store/listings')])
      .then(([me, mine]) => {
        setData(me);
        setListings(mine.items || []);
        if (me.store) setStoreForm({ name: me.store.name, description: me.store.description || '', logo_url: me.store.logo_url || '' });
      })
      .catch(setError);
  }, [tick]);

  const apply = async (e) => {
    e.preventDefault();
    setBusy(true);
    setFormError(null);
    try {
      await api('/marketplace/store', { method: 'POST', body: storeForm });
      toast.success('Store application submitted for review.');
      setTick((t) => t + 1);
    } catch (err) { setFormError(err); } finally { setBusy(false); }
  };

  const startCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_LISTING, currency: 'USD' });
    setFormError(null);
    setOpen(true);
  };

  const startEdit = (listing) => {
    setEditing(listing);
    setForm({
      title: listing.title, description: listing.description || '', price: Number(listing.price),
      currency: listing.currency, stock: Number(listing.stock), kind: listing.kind,
      category_id: listing.category_id ? String(listing.category_id) : '',
      images: listing.images || [], status: listing.status,
    });
    setFormError(null);
    setOpen(true);
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setFormError(null);
    try {
      const body = { ...form, category_id: form.category_id || null, images: form.images };
      if (editing) await api(`/marketplace/listings/${editing.id}`, { method: 'PATCH', body });
      else await api('/marketplace/listings', { method: 'POST', body });
      setOpen(false);
      setTick((t) => t + 1);
      toast.success(editing ? 'Listing updated.' : 'Listing published.');
    } catch (err) { setFormError(err); } finally { setBusy(false); }
  };

  const remove = async (listing) => {
    if (!window.confirm('Remove this listing from the marketplace?')) return;
    try {
      await api(`/marketplace/listings/${listing.id}`, { method: 'DELETE' });
      setTick((t) => t + 1);
      toast.success('Listing removed.');
    } catch (err) { toast.error(err.message); }
  };

  if (error) return <ErrorBox error={error} onRetry={() => setTick((t) => t + 1)} />;
  if (!data) return <LoadingBlock />;

  if (!data.store) {
    return (
      <div>
        <PageHead title="Seller studio" subtitle="Open a store on the ICEBACK marketplace. Stores are reviewed before listings go live." />
        <div className="grid two">
          <form className="card col" onSubmit={apply}>
            <h3>Apply for a store</h3>
            {formError && <div className="alert error">{formError.message}</div>}
            <Field label="Store name *"><input className="input" required value={storeForm.name} onChange={(e) => setStoreForm({ ...storeForm, name: e.target.value })} /></Field>
            <Field label="What do you sell?"><textarea className="textarea" rows={3} value={storeForm.description} onChange={(e) => setStoreForm({ ...storeForm, description: e.target.value })} /></Field>
            <Field label="Store logo"><Uploader value={storeForm.logo_url} onChange={(url) => setStoreForm({ ...storeForm, logo_url: url })} label="Upload logo" /></Field>
            <button className="btn btn-primary" disabled={busy}>{busy ? 'Submitting…' : 'Submit application'}</button>
          </form>
          <div className="card">
            <h3>How selling works</h3>
            <ul className="col small muted mt" style={{ gap: 10 }}>
              <li>1. Apply — an administrator reviews your store.</li>
              <li>2. Publish listings with real photos, prices and stock.</li>
              <li>3. Buyers order; you receive a notification.</li>
              <li>4. Payment is verified, then you prepare and deliver.</li>
              <li>5. Commission is recorded per order at the platform rate.</li>
            </ul>
            <p className="tiny muted mt">ICEBACK does not pay out from unverified orders. Payout records appear once an administrator processes them.</p>
          </div>
        </div>
      </div>
    );
  }

  const { store, stats } = data;

  return (
    <div>
      <PageHead
        title={store.name}
        subtitle={`Public store page: /store/${store.slug}`}
        actions={(
          <>
            <Badge>{store.status}</Badge>
            <Link to={`/store/${store.slug}`} className="btn btn-sm">View public page</Link>
            {store.status === 'approved' && (
              <button className="btn btn-primary" onClick={startCreate}><Icon name="plus" size={16} /> New listing</button>
            )}
          </>
        )}
      />

      {store.status !== 'approved' && (
        <div className="alert warn mb">
          <Icon name="shield" size={18} />
          <div className="small">
            {store.status === 'pending' && 'Your store is waiting for administrator approval. You can prepare your listings, but they will not appear publicly until the store is approved.'}
            {store.status === 'rejected' && `Your store was rejected. ${store.review_note || ''}`}
            {store.status === 'suspended' && `Your store is suspended. ${store.review_note || ''}`}
          </div>
        </div>
      )}

      <div className="grid four mb">
        <Stat label="Listings" value={number(stats.listings)} foot={`${stats.active_listings} active`} icon="tag" />
        <Stat label="Orders" value={number(stats.orders)} icon="cart" />
        <Stat label="Gross sales" value={money(stats.gross_sales)} foot="paid and fulfilled orders" icon="wallet" accent />
        <Stat label="Commission" value={`${store.commission_percent ?? 'platform'}%`} foot="per order" icon="chart" />
      </div>

      {listings.length === 0 ? (
        <div className="card">
          <Empty icon="tag" title="No listings yet" text="Publish your first product or service. Real photos and honest descriptions sell best." />
        </div>
      ) : (
        <div className="card tight">
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Listing</th><th>Category</th><th>Type</th><th className="right">Price</th><th className="right">Stock</th><th>Status</th><th className="right">Actions</th></tr></thead>
              <tbody>
                {listings.map((l) => (
                  <tr key={l.id}>
                    <td>
                      <div className="row" style={{ gap: 10 }}>
                        <div className="listing-thumb" style={{ width: 42, height: 42, aspectRatio: 'auto', borderRadius: 8 }}>
                          {l.images?.[0] ? <img src={l.images[0]} alt="" /> : <Icon name="tag" size={16} />}
                        </div>
                        <strong className="small">{l.title}</strong>
                      </div>
                    </td>
                    <td className="small">{categories.find((c) => c.id === l.category_id)?.name || '—'}</td>
                    <td><Badge>{l.kind}</Badge></td>
                    <td className="num">{l.currency} {Number(l.price).toFixed(2)}</td>
                    <td className="num">{l.stock}</td>
                    <td><Badge>{l.status}</Badge></td>
                    <td>
                      <div className="actions">
                        <button className="btn btn-sm" onClick={() => startEdit(l)} aria-label="Edit"><Icon name="edit" size={14} /></button>
                        <button className="btn btn-sm btn-danger" onClick={() => remove(l)} aria-label="Remove"><Icon name="trash" size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="card mt">
        <div className="card-title"><h3>Store settings</h3></div>
        <div className="row wrap">
          <Link to="/app/seller/orders" className="btn">Seller orders</Link>
          <Link to="/app/billing" className="btn">Add-ons</Link>
        </div>
        <p className="tiny muted mt">Payout records are created by the platform administrator after verified orders are fulfilled.</p>
      </div>

      <Modal
        open={open}
        wide
        title={editing ? 'Edit listing' : 'New listing'}
        onClose={() => setOpen(false)}
        footer={(
          <>
            <button className="btn btn-ghost" type="button" onClick={() => setOpen(false)}>Cancel</button>
            <button className="btn btn-primary" type="submit" form="listing-form" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save listing' : 'Publish listing'}</button>
          </>
        )}
      >
        <form id="listing-form" onSubmit={save}>
          {formError && <div className="alert error mb">{formError.message}</div>}
          <div className="form-grid">
            <Field label="Title *" className="full"><input className="input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
            <Field label="Description" className="full"><textarea className="textarea" rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
            <Field label="Price *"><input className="input" type="number" min="0" step="0.01" required value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></Field>
            <Field label="Currency">
              <select className="select" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })}>
                {['USD', 'ZAR', 'GBP', 'EUR'].map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Category">
              <select className="select" value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })}>
                <option value="">Uncategorised</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Type">
              <select className="select" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                <option value="physical">Physical product</option>
                <option value="digital">Digital product</option>
                <option value="service">Service</option>
              </select>
            </Field>
            <Field label="Stock"><input className="input" type="number" min="0" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} /></Field>
            <Field label="Status">
              <select className="select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="active">Active</option>
                <option value="draft">Draft</option>
                <option value="sold_out">Sold out</option>
              </select>
            </Field>
            <Field label="Photos" className="full" hint="Up to 3 images. The first one is the cover.">
              <div className="row wrap">
                {form.images.map((img, i) => (
                  <div key={img} style={{ position: 'relative' }}>
                    <img src={img} alt="" style={{ width: 84, height: 84, objectFit: 'cover', borderRadius: 10, border: '1px solid var(--line)' }} />
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      style={{ position: 'absolute', top: 4, right: 4, padding: '2px 6px' }}
                      onClick={() => setForm((f) => ({ ...f, images: f.images.filter((_, idx) => idx !== i) }))}
                    >×</button>
                  </div>
                ))}
                {form.images.length < 3 && (
                  <Uploader
                    value=""
                    onChange={(url) => url && setForm((f) => ({ ...f, images: [...f.images, url] }))}
                    label="Add photo"
                    compact
                    preview={false}
                  />
                )}
              </div>
            </Field>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function SellerOrders() {
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    api('/marketplace/seller/orders').then((d) => setItems(d.items)).catch(setError);
  }, [tick]);

  const setStatus = async (order, status) => {
    try {
      await api(`/marketplace/orders/${order.id}/status`, { method: 'PATCH', body: { status } });
      toast.success(`Order marked ${status}.`);
      setTick((t) => t + 1);
    } catch (err) { toast.error(err.message); }
  };

  return (
    <div>
      <PageHead title="Seller orders" subtitle="Orders that include your listings. The buyer is notified when you update the status." />
      {error ? <ErrorBox error={error} /> : !items ? <LoadingBlock /> : items.length === 0 ? (
        <div className="card"><Empty icon="cart" title="No orders yet" text="When a buyer orders one of your listings it appears here after payment is verified." /></div>
      ) : (
        <div className="col">
          {items.map((o) => (
            <div key={o.id} className="card">
              <div className="row between wrap mb">
                <div>
                  <strong>{o.reference}</strong>
                  <div className="tiny muted">{date(o.created_at)} · buyer {o.buyer_name} (@{o.buyer_username})</div>
                </div>
                <div className="row">
                  <Badge>{o.status}</Badge>
                  <strong>{money(o.seller_total)}</strong>
                </div>
              </div>
              <div className="small muted">{(o.items || []).map((i) => `${i.qty}× ${i.title}`).join(' · ')}</div>
              {o.delivery_address && <div className="tiny muted mt">Deliver to: {o.delivery_address}</div>}
              <div className="row wrap mt">
                {['processing', 'shipped', 'delivered'].map((s) => (
                  <button key={s} className="btn btn-sm" disabled={['pending_payment', 'cancelled', 'refunded', 'disputed'].includes(o.status)} onClick={() => setStatus(o, s)}>{s}</button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
