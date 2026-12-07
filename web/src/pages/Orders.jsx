import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useCart } from '../lib/cart';
import { useToast } from '../lib/toast';
import { date, money } from '../lib/format';
import { Badge, Empty, ErrorBox, Field, LoadingBlock, Modal, PageHead } from '../components/UI';
import Icon from '../components/Icon';

export function Cart() {
  const cart = useCart();
  const toast = useToast();
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [placed, setPlaced] = useState(null);

  const checkout = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api('/marketplace/orders', {
        method: 'POST',
        body: {
          items: cart.items.map((i) => ({ listing_id: i.listing_id, qty: i.qty })),
          delivery_address: address,
          notes,
        },
      });
      setPlaced(res);
      cart.clear();
      toast.success('Order created. Complete payment to release it to the seller.');
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHead title="Cart" subtitle="Prices are recalculated on the server at checkout." actions={<Link to="/app/marketplace" className="btn btn-sm">Continue shopping</Link>} />

      {cart.items.length === 0 && !placed ? (
        <div className="card">
          <Empty icon="cart" title="Your cart is empty" text="Browse the marketplace and add a product, digital item or service." action={<Link to="/app/marketplace" className="btn btn-primary btn-sm">Browse marketplace</Link>} />
        </div>
      ) : cart.items.length > 0 ? (
        <div className="grid two" style={{ alignItems: 'start' }}>
          <div className="card">
            {cart.items.map((item) => (
              <div key={item.listing_id} className="cart-line">
                {item.image ? <img src={item.image} alt="" /> : <div className="listing-thumb" style={{ width: 54, height: 54, borderRadius: 8, aspectRatio: 'auto' }}><Icon name="tag" size={18} /></div>}
                <div className="grow">
                  <Link to={`/marketplace/${item.listing_id}`} className="small bold">{item.title}</Link>
                  <div className="tiny muted">{item.store_name} · {item.kind}</div>
                </div>
                <div className="qty">
                  <button onClick={() => cart.setQty(item.listing_id, item.qty - 1)} aria-label="Decrease">−</button>
                  <span>{item.qty}</span>
                  <button onClick={() => cart.setQty(item.listing_id, item.qty + 1)} aria-label="Increase">+</button>
                </div>
                <strong className="small nowrap">{item.currency} {(item.price * item.qty).toFixed(2)}</strong>
                <button className="btn btn-sm btn-ghost" onClick={() => cart.remove(item.listing_id)} aria-label="Remove"><Icon name="trash" size={14} /></button>
              </div>
            ))}
            <div className="row between mt-lg"><span className="muted">Subtotal</span><strong>{money(cart.total)}</strong></div>
          </div>

          <form className="card col" onSubmit={checkout}>
            <h3>Checkout</h3>
            {error && <div className="alert error">{error.message}</div>}
            <Field label="Delivery address" hint="Required for physical products.">
              <textarea className="textarea" rows={3} value={address} onChange={(e) => setAddress(e.target.value)} />
            </Field>
            <Field label="Note to seller">
              <textarea className="textarea" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </Field>
            <button className="btn btn-primary" disabled={busy}>{busy ? 'Placing order…' : `Place order · ${money(cart.total)}`}</button>
            <p className="tiny muted">
              Placing an order creates a payment record. The seller is notified but cannot fulfil until the payment is verified.
              ICEBACK never marks an order paid without a verified payment.
            </p>
          </form>
        </div>
      ) : null}

      <Modal open={!!placed} title="Order created" onClose={() => setPlaced(null)}>
        {placed && (
          <>
            <div className="alert warn mb">
              <Icon name="wallet" size={16} />
              <div className="small">Your order is recorded but <strong>awaiting payment verification</strong>.</div>
            </div>
            <div className="kv">
              <dt>Order reference</dt><dd><strong>{placed.item.reference}</strong></dd>
              <dt>Total</dt><dd>{money(placed.item.total)}</dd>
              <dt>Payment reference</dt><dd>{placed.payment.reference}</dd>
              <dt>Payment status</dt><dd><Badge>{placed.payment.status}</Badge></dd>
            </div>
            <div className="row mt">
              <Link to="/app/marketplace/orders" className="btn btn-primary" onClick={() => setPlaced(null)}>View my orders</Link>
              <Link to="/app/billing" className="btn" onClick={() => setPlaced(null)}>Payment details</Link>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}

export function MyOrders() {
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);
  const [detail, setDetail] = useState(null);
  const [tick, setTick] = useState(0);
  const [disputeReason, setDisputeReason] = useState('');
  const [review, setReview] = useState({ listing_id: null, rating: 5, body: '' });

  useEffect(() => {
    api('/marketplace/orders').then((d) => setItems(d.items)).catch(setError);
  }, [tick]);

  const open = async (order) => {
    try { setDetail(await api(`/marketplace/orders/${order.id}`)); } catch (err) { toast.error(err.message); }
  };

  const cancel = async (order) => {
    if (!window.confirm('Cancel this unpaid order?')) return;
    try {
      await api(`/marketplace/orders/${order.id}/cancel`, { method: 'POST' });
      toast.success('Order cancelled.');
      setDetail(null);
      setTick((t) => t + 1);
    } catch (err) { toast.error(err.message); }
  };

  const openDispute = async () => {
    if (!disputeReason.trim()) { toast.error('Describe the problem first.'); return; }
    try {
      await api(`/marketplace/orders/${detail.item.id}/dispute`, { method: 'POST', body: { reason: disputeReason } });
      toast.success('Dispute opened. An administrator will review it.');
      setDisputeReason('');
      setDetail(null);
      setTick((t) => t + 1);
    } catch (err) { toast.error(err.message); }
  };

  const submitReview = async () => {
    try {
      await api(`/marketplace/listings/${review.listing_id}/reviews`, {
        method: 'POST', body: { rating: Number(review.rating), body: review.body },
      });
      toast.success('Review saved.');
      setReview({ listing_id: null, rating: 5, body: '' });
    } catch (err) { toast.error(err.message); }
  };

  return (
    <div>
      <PageHead title="My orders" subtitle="Marketplace purchases and their real payment status." actions={<Link to="/app/marketplace" className="btn btn-sm">Browse marketplace</Link>} />
      {error ? <ErrorBox error={error} /> : !items ? <LoadingBlock /> : items.length === 0 ? (
        <div className="card"><Empty icon="receipt" title="No orders yet" text="Your marketplace orders will appear here with their payment and delivery status." /></div>
      ) : (
        <div className="card tight">
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Reference</th><th>Items</th><th>Placed</th><th className="right">Total</th><th>Status</th><th /></tr></thead>
              <tbody>
                {items.map((o) => (
                  <tr key={o.id}>
                    <td><strong className="small">{o.reference}</strong></td>
                    <td className="small">{(o.items || []).map((i) => `${i.qty}× ${i.title}`).join(', ')}</td>
                    <td className="muted small">{date(o.created_at)}</td>
                    <td className="num">{money(o.total)}</td>
                    <td><Badge>{o.status}</Badge></td>
                    <td><button className="btn btn-sm" onClick={() => open(o)}>Open</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={!!detail} wide title={detail ? `Order ${detail.item.reference}` : ''} onClose={() => setDetail(null)}>
        {detail && (
          <>
            <div className="row between wrap mb">
              <Badge>{detail.item.status}</Badge>
              <strong>{money(detail.item.total)}</strong>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Item</th><th className="right">Qty</th><th className="right">Price</th></tr></thead>
                <tbody>
                  {detail.items.map((i) => (
                    <tr key={i.id}>
                      <td>{i.title}</td>
                      <td className="num">{i.qty}</td>
                      <td className="num">{money(i.unit_price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="kv mt">
              <dt>Delivery address</dt><dd>{detail.item.delivery_address || '—'}</dd>
              <dt>Payment</dt><dd>{detail.payment ? <>{detail.payment.reference} · <Badge>{detail.payment.status}</Badge></> : 'No payment record'}</dd>
              <dt>Commission</dt><dd>{money(detail.item.commission)}</dd>
            </div>

            {detail.item.status === 'pending_payment' && (
              <button className="btn btn-danger mt" onClick={() => cancel(detail.item)}>Cancel unpaid order</button>
            )}

            {detail.item.status === 'delivered' && (
              <div className="card flat mt">
                <strong className="small">Leave a review</strong>
                <div className="row wrap mt">
                  {detail.items.map((i) => (
                    <button key={i.id} className="btn btn-sm" onClick={() => setReview({ listing_id: i.listing_id, rating: 5, body: '' })}>
                      Review “{i.title}”
                    </button>
                  ))}
                </div>
              </div>
            )}

            {!['cancelled', 'refunded', 'disputed'].includes(detail.item.status) && (
              <div className="mt-lg">
                <strong className="small">Problem with this order?</strong>
                <textarea className="textarea mt" rows={2} placeholder="Describe what went wrong…" value={disputeReason} onChange={(e) => setDisputeReason(e.target.value)} />
                <button className="btn btn-sm mt" onClick={openDispute}>Open dispute</button>
                {detail.dispute && <div className="tiny muted mt">Existing dispute: <Badge>{detail.dispute.status}</Badge></div>}
              </div>
            )}
          </>
        )}
      </Modal>

      <Modal open={!!review.listing_id} title="Write a review" onClose={() => setReview({ listing_id: null, rating: 5, body: '' })}>
        <div className="field">
          <label>Rating</label>
          <select className="select" value={review.rating} onChange={(e) => setReview({ ...review, rating: e.target.value })}>
            {[5, 4, 3, 2, 1].map((r) => <option key={r} value={r}>{r} star{r === 1 ? '' : 's'}</option>)}
          </select>
        </div>
        <div className="field mt">
          <label>Comment</label>
          <textarea className="textarea" rows={3} value={review.body} onChange={(e) => setReview({ ...review, body: e.target.value })} />
        </div>
        <div className="modal-foot">
          <button className="btn btn-primary" onClick={submitReview}>Save review</button>
        </div>
      </Modal>
    </div>
  );
}
