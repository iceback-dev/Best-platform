import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { get, post, money } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast, Modal } from '../lib/ui';
import { IconSearch, IconStore, IconPlus, IconTrash, IconArrow, IconShield, IconCheck } from '../components/Icons';
import AdSlot from '../components/AdSlot';

const CART_KEY = 'iceback:cart';
const SORTS = [['recent', 'Newest'], ['price_asc', 'Price: low to high'], ['price_desc', 'Price: high to low'], ['rating', 'Top rated']];
const METHODS = [['ecocash', 'EcoCash'], ['onemoney', 'OneMoney'], ['bank', 'Bank transfer'], ['card', 'International card']];

function readCart() {
  try { return JSON.parse(localStorage.getItem(CART_KEY) || '[]'); } catch { return []; }
}

export default function Marketplace() {
  const { user } = useAuth();
  const { ok, err } = useToast();
  const [categories, setCategories] = useState([]);
  const [listings, setListings] = useState(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('recent');
  const [max, setMax] = useState('');
  const [cart, setCart] = useState(readCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [method, setMethod] = useState('ecocash');
  const [order, setOrder] = useState(null);
  const [busy, setBusy] = useState(false);
  const timer = useRef(null);

  useEffect(() => { get('/categories').then(setCategories).catch(() => {}); }, []);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (category) params.set('category', category);
    if (sort) params.set('sort', sort);
    if (max) params.set('max', max);
    try { setListings(await get(`/marketplace?${params.toString()}`)); } catch { setListings([]); }
  }, [query, category, sort, max]);

  useEffect(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(load, 220);
    return () => clearTimeout(timer.current);
  }, [load]);

  useEffect(() => { localStorage.setItem(CART_KEY, JSON.stringify(cart)); }, [cart]);

  const add = (listing) => {
    setCart((list) => {
      const found = list.find((i) => i.id === listing.id);
      if (found) return list.map((i) => (i.id === listing.id ? { ...i, qty: Math.min(i.qty + 1, listing.stock) } : i));
      return [...list, { id: listing.id, title: listing.title, price: listing.price, qty: 1, stock: listing.stock }];
    });
    ok(`Added “${listing.title}” to cart.`);
  };

  const changeQty = (id, delta) => setCart((list) => list.map((i) => (i.id === id ? { ...i, qty: Math.max(1, Math.min(i.stock, i.qty + delta)) } : i)));
  const remove = (id) => setCart((list) => list.filter((i) => i.id !== id));

  const total = useMemo(() => cart.reduce((s, i) => s + i.price * i.qty, 0), [cart]);

  const checkout = async () => {
    if (!user) { err('Please sign in to check out.'); return; }
    setBusy(true);
    try {
      const res = await post('/orders', { items: cart.map((i) => ({ listingId: i.id, qty: i.qty })), method });
      setOrder(res);
      setCart([]);
      setCartOpen(false);
      await load();
      ok('Order created. Complete payment with the reference shown.');
    } catch (e) {
      err(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <div className="container">
          <span className="eyebrow">ICEBACK Marketplace</span>
          <h1 style={{ marginTop: '0.6rem' }}>Buy and sell across Zimbabwe, Africa and the world.</h1>
          <p className="lead">Physical products, digital products and services from sellers reviewed by ICEBACK.</p>

          <div className="card" style={{ marginTop: '1.4rem', padding: '0.8rem' }}>
            <div className="row-wrap" style={{ gap: '0.6rem' }}>
              <div className="search-box" style={{ flex: 1, maxWidth: 'none', minWidth: 200 }}>
                <IconSearch />
                <input className="input" placeholder="Search phones, furniture, services…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search marketplace" />
              </div>
              <select className="select" style={{ width: 180 }} value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort results">
                {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <input className="input" style={{ width: 150 }} type="number" min="0" placeholder="Max price" value={max} onChange={(e) => setMax(e.target.value)} aria-label="Maximum price" />
              <button className="btn btn-primary" onClick={() => setCartOpen(true)}>
                Cart {cart.length ? <span className="badge badge-blue">{cart.length}</span> : null}
              </button>
            </div>
            <div className="chip-row" style={{ marginTop: '0.7rem' }}>
              <button className={`chip${category === '' ? ' active' : ''}`} onClick={() => setCategory('')}>All categories</button>
              {categories.map((c) => (
                <button key={c.slug} className={`chip${category === c.slug ? ' active' : ''}`} onClick={() => setCategory(c.slug)}>{c.name}</button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="container" style={{ marginBottom: '1rem' }}><AdSlot placement="marketplace" /></div>

      <section className="section-tight" style={{ paddingBottom: '4rem' }}>
        <div className="container">
          {!listings ? (
            <div className="grid grid-4">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="skeleton" style={{ height: 260 }} />)}</div>
          ) : listings.length ? (
            <>
              <div className="row-between" style={{ marginBottom: '0.9rem' }}>
                <span className="small muted">{listings.length} listing{listings.length === 1 ? '' : 's'}</span>
                {category ? <button className="btn btn-ghost btn-sm" onClick={() => setCategory('')}>Clear filters</button> : null}
              </div>
              <div className="grid grid-4">
                {listings.map((l) => (
                  <div key={l.id} className="card card-hover product-card">
                    <div className="product-media">
                      <IconStore />
                      {l.featured ? <span className="badge badge-violet" style={{ position: 'absolute', top: 8, left: 8 }}>Featured</span> : null}
                    </div>
                    <strong className="small" style={{ lineHeight: 1.35, minHeight: '2.6em' }}>{l.title}</strong>
                    <div className="row-between">
                      <span className="price-tag">{money(l.price)}</span>
                      <span className="badge">{l.condition === 'new' ? 'New' : 'Used'}</span>
                    </div>
                    <div className="tiny muted row-between">
                      <span>★ {l.rating} ({l.reviews})</span>
                      <span>{l.location || 'Digital'}</span>
                    </div>
                    <button className="btn btn-ghost btn-block btn-sm" onClick={() => add(l)} disabled={l.stock < 1} style={{ marginTop: 'auto' }}>
                      {l.stock < 1 ? 'Out of stock' : <><IconPlus width="14" height="14" /> Add to cart</>}
                    </button>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="empty">
              <IconStore />
              <strong>No listings match your filters.</strong>
              <span className="small">Try a different search or clear the filters.</span>
              <button className="btn btn-ghost btn-sm" onClick={() => { setQuery(''); setCategory(''); setMax(''); }}>Clear all</button>
            </div>
          )}

          <div className="notice notice-info" style={{ marginTop: '1.6rem' }}>
            <IconShield width="18" height="18" style={{ flex: 'none', marginTop: 2 }} />
            <span className="small">
              <strong>Buyer protection:</strong> pay only through a confirmed ICEBACK reference. Sellers are paid
              after a verified transaction, and you can open a dispute from your order history.
            </span>
          </div>
        </div>
      </section>

      <Modal open={cartOpen} onClose={() => setCartOpen(false)} title={`Your cart${cart.length ? ` (${cart.length})` : ''}`}>
        {cart.length ? (
          <div className="stack">
            {cart.map((i) => (
              <div key={i.id} className="row-between" style={{ gap: '0.6rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.6rem' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="small" style={{ fontWeight: 700 }}>{i.title}</div>
                  <div className="tiny muted">{money(i.price)} each</div>
                </div>
                <div className="row" style={{ gap: '0.35rem' }}>
                  <button className="btn btn-ghost btn-sm" onClick={() => changeQty(i.id, -1)} aria-label="Decrease quantity">−</button>
                  <span className="mono small" style={{ minWidth: 20, textAlign: 'center' }}>{i.qty}</span>
                  <button className="btn btn-ghost btn-sm" onClick={() => changeQty(i.id, 1)} aria-label="Increase quantity">+</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => remove(i.id)} aria-label={`Remove ${i.title}`}><IconTrash width="14" height="14" /></button>
                </div>
              </div>
            ))}
            <div className="row-between">
              <span className="small muted">Total</span>
              <strong style={{ fontSize: '1.2rem' }}>{money(total)}</strong>
            </div>
            <label className="field">
              <span className="label">How will you pay?</span>
              <select className="select" value={method} onChange={(e) => setMethod(e.target.value)}>
                {METHODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
            <p className="tiny muted">
              No money is taken here. Your order is created with a unique reference; an administrator confirms
              payment before the seller is paid. We never ask for a PIN or card number.
            </p>
            {user ? (
              <button className="btn btn-primary btn-block" onClick={checkout} disabled={busy}>
                {busy ? 'Creating order…' : `Create order · ${money(total)}`}
              </button>
            ) : (
              <Link to="/login" className="btn btn-primary btn-block">Sign in to check out <IconArrow width="15" height="15" /></Link>
            )}
          </div>
        ) : (
          <div className="empty">
            <IconStore />
            <strong>Your cart is empty.</strong>
            <span className="small">Add something you like from the marketplace.</span>
          </div>
        )}
      </Modal>

      <Modal open={!!order} onClose={() => setOrder(null)} title="Order created">
        {order ? (
          <div className="stack">
            <div className="notice" style={{ background: 'var(--ok-soft)', borderColor: 'rgba(47,191,113,0.35)', color: '#9ff0c0' }}>
              <IconCheck width="18" height="18" style={{ flex: 'none', marginTop: 2 }} />
              <span>Your order is recorded and awaiting payment confirmation.</span>
            </div>
            <div className="card" style={{ background: 'var(--surface)' }}>
              <div className="row-between"><span className="small muted">Reference</span><strong className="mono">{order.reference}</strong></div>
              <div className="row-between" style={{ marginTop: 6 }}><span className="small muted">Total</span><strong>{money(order.total)}</strong></div>
              <div className="row-between" style={{ marginTop: 6 }}><span className="small muted">Method</span><span style={{ textTransform: 'capitalize' }}>{order.method}</span></div>
              <div className="row-between" style={{ marginTop: 6 }}><span className="small muted">Status</span><span className="badge badge-warn">Awaiting payment</span></div>
            </div>
            <p className="tiny muted">{order.note}</p>
            <Link to="/app" className="btn btn-ghost btn-block">View my orders in the workspace</Link>
          </div>
        ) : null}
      </Modal>
    </>
  );
}
