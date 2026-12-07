import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import PublicShell from '../components/PublicShell';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useCart } from '../lib/cart';
import { useToast } from '../lib/toast';
import { date, money } from '../lib/format';
import { Badge, Empty, ErrorBox, LoadingBlock, Stars } from '../components/UI';
import Icon from '../components/Icon';

export function Marketplace() {
  const { user } = useAuth();
  const cart = useCart();
  const toast = useToast();
  const [categories, setCategories] = useState([]);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [kind, setKind] = useState('');
  const [sort, setSort] = useState('');
  const [min, setMin] = useState('');
  const [max, setMax] = useState('');
  const [page, setPage] = useState(1);
  const { pathname } = useLocation();
  const embedded = pathname.startsWith('/app');

  useEffect(() => { api('/marketplace/categories').then((d) => setCategories(d.items)).catch(() => {}); }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ page: String(page), limit: '24' });
      if (q) params.set('q', q);
      if (category) params.set('category', category);
      if (kind) params.set('kind', kind);
      if (sort) params.set('sort', sort);
      if (min) params.set('min', min);
      if (max) params.set('max', max);
      setError(null);
      api(`/marketplace/listings?${params}`).then(setData).catch(setError);
    }, q ? 280 : 0);
    return () => clearTimeout(timer);
  }, [q, category, kind, sort, min, max, page]);

  const addToCart = (listing) => {
    if (listing.kind === 'physical' && Number(listing.stock) <= 0) {
      toast.error('This item is out of stock.');
      return;
    }
    cart.add(listing);
    toast.success('Added to cart.');
  };

  const content = (
      <div className="container section tight">
        <div className="row between wrap">
          <div>
            <div className="eyebrow">ICEBACK Marketplace</div>
            <h1 style={{ fontSize: '1.9rem', marginTop: 6 }}>Buy and sell worldwide</h1>
            <p className="muted small">Physical products, digital goods and services from verified storefronts.</p>
          </div>
          <div className="row">
            <Link to="/app/seller" className="btn">Sell on ICEBACK</Link>
            <Link to="/app/marketplace/cart" className="btn btn-primary"><Icon name="cart" size={15} /> Cart ({cart.count})</Link>
          </div>
        </div>

        <div className="row wrap mt-lg" style={{ gap: 8 }}>
          <input className="input" style={{ flex: 1, minWidth: 220 }} placeholder="Search the marketplace…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
          <select className="select" style={{ width: 170 }} value={kind} onChange={(e) => { setKind(e.target.value); setPage(1); }}>
            <option value="">All types</option>
            <option value="physical">Physical</option>
            <option value="digital">Digital</option>
            <option value="service">Services</option>
          </select>
          <select className="select" style={{ width: 160 }} value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="">Newest</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
            <option value="rating">Best rated</option>
          </select>
          <input className="input" style={{ width: 110 }} type="number" placeholder="Min" value={min} onChange={(e) => setMin(e.target.value)} />
          <input className="input" style={{ width: 110 }} type="number" placeholder="Max" value={max} onChange={(e) => setMax(e.target.value)} />
        </div>

        <div className="row wrap mt" style={{ gap: 6 }}>
          <button className={`chip ${category === '' ? 'active' : ''}`} onClick={() => { setCategory(''); setPage(1); }}>All categories</button>
          {categories.map((c) => (
            <button key={c.id} className={`chip ${category === c.slug ? 'active' : ''}`} onClick={() => { setCategory(c.slug); setPage(1); }}>
              {c.name} <span className="tiny muted">{c.listing_count}</span>
            </button>
          ))}
        </div>

        <div className="mt-lg">
          {error ? <ErrorBox error={error} /> : !data ? <LoadingBlock /> : data.items.length === 0 ? (
            <div className="card"><Empty icon="store" title="No listings match" text="Try a different search, or be the first seller in this category." action={<Link to="/app/seller" className="btn btn-primary btn-sm">Open a store</Link>} /></div>
          ) : (
            <>
              <div className="grid auto">
                {data.items.map((l) => (
                  <div key={l.id} className="listing-card">
                    <Link to={`/marketplace/${l.id}`}>
                      <div className="listing-thumb">
                        {l.images?.[0] ? <img src={l.images[0]} alt={l.title} /> : <Icon name="tag" size={26} />}
                      </div>
                    </Link>
                    <div className="listing-body">
                      <span className="tiny muted truncate">{l.category_name || 'Marketplace'} · {l.store_name}</span>
                      <Link to={`/marketplace/${l.id}`}><strong className="truncate">{l.title}</strong></Link>
                      <div className="row between">
                        <span className="listing-price">{l.currency} {Number(l.price).toFixed(2)}</span>
                        {Number(l.avg_rating) > 0 && <span className="tiny"><Stars rating={l.avg_rating} /> {l.avg_rating}</span>}
                      </div>
                      <button className="btn btn-sm btn-primary mt" onClick={() => addToCart(l)} disabled={l.kind === 'physical' && Number(l.stock) <= 0}>
                        {l.kind === 'physical' && Number(l.stock) <= 0 ? 'Out of stock' : 'Add to cart'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="row" style={{ justifyContent: 'center', marginTop: 22 }}>
                <button className="btn btn-sm" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
                <span className="small muted">Page {page} · {data.total} listings</span>
                <button className="btn btn-sm" disabled={data.items.length < 24} onClick={() => setPage((p) => p + 1)}>Next</button>
              </div>
            </>
          )}
        </div>

        {!user && (
          <p className="small muted mt-lg">
            You can browse freely. <Link className="link" to="/login">Sign in</Link> to checkout and track your orders.
          </p>
        )}
      </div>
  );
  return embedded ? content : <PublicShell>{content}</PublicShell>;
}

export function ListingDetail() {
  const { id } = useParams();
  const cart = useCart();
  const toast = useToast();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [image, setImage] = useState(0);

  useEffect(() => {
    api(`/marketplace/listings/${id}`).then((d) => { setData(d); setImage(0); }).catch(setError);
  }, [id]);

  if (error) return <PublicShell><div className="container section"><ErrorBox error={error} /></div></PublicShell>;
  if (!data) return <PublicShell><div className="container section"><LoadingBlock /></div></PublicShell>;

  const { item, reviews } = data;
  const images = item.images?.length ? item.images : [];

  return (
    <PublicShell>
      <div className="container section tight">
        <Link to="/marketplace" className="small muted row"><Icon name="arrowRight" size={14} style={{ transform: 'rotate(180deg)' }} /> Back to marketplace</Link>
        <div className="grid two mt" style={{ alignItems: 'start' }}>
          <div>
            <div className="card tight" style={{ padding: 8 }}>
              <div className="listing-thumb" style={{ aspectRatio: '4/3', borderRadius: 12 }}>
                {images[image] ? <img src={images[image]} alt={item.title} /> : <Icon name="tag" size={40} />}
              </div>
            </div>
            {images.length > 1 && (
              <div className="row mt">
                {images.map((img, i) => (
                  <button key={img} className="btn btn-sm" style={{ padding: 0, border: i === image ? '2px solid var(--blue)' : '1px solid var(--line)' }} onClick={() => setImage(i)}>
                    <img src={img} alt="" style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 8 }} />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="row wrap" style={{ gap: 8 }}>
              <Badge>{item.kind}</Badge>
              {item.category_name && <Badge tone="neutral">{item.category_name}</Badge>}
              {Number(item.avg_rating) > 0 && <span className="small"><Stars rating={item.avg_rating} /> {item.avg_rating} ({item.review_count})</span>}
            </div>
            <h1 style={{ fontSize: '1.7rem', margin: '10px 0' }}>{item.title}</h1>
            <div className="listing-price" style={{ fontSize: '1.5rem' }}>{item.currency} {Number(item.price).toFixed(2)}</div>
            <p className="small muted mt">{item.kind === 'physical' ? `${item.stock} in stock` : 'Available on order'}</p>

            <div className="row wrap mt">
              <button
                className="btn btn-primary btn-lg"
                disabled={item.kind === 'physical' && Number(item.stock) <= 0}
                onClick={() => { cart.add(item); toast.success('Added to cart.'); }}
              >
                <Icon name="cart" size={16} /> {item.kind === 'physical' && Number(item.stock) <= 0 ? 'Out of stock' : 'Add to cart'}
              </button>
              <Link to="/app/marketplace/cart" className="btn btn-lg">Go to cart</Link>
            </div>

            <div className="card mt-lg">
              <div className="row between">
                <Link to={`/store/${item.store_slug}`} className="row" style={{ gap: 10 }}>
                  <div className="avatar" style={{ width: 40, height: 40 }}>{item.store_name?.slice(0, 2).toUpperCase()}</div>
                  <div>
                    <strong className="small">{item.store_name}</strong>
                    <div className="tiny muted">View store</div>
                  </div>
                </Link>
                <Badge tone="green">verified store</Badge>
              </div>
            </div>

            {item.description && (
              <div className="mt-lg">
                <h3>Description</h3>
                <p className="small muted mt" style={{ whiteSpace: 'pre-wrap' }}>{item.description}</p>
              </div>
            )}

            <p className="tiny muted mt-lg">
              Buyer protection: open a dispute from your order if the item is not as described. Refunds are
              recorded against the original payment and reviewed by an administrator.
            </p>
          </div>
        </div>

        <div className="mt-lg">
          <h3>Reviews ({reviews.length})</h3>
          {reviews.length === 0 ? (
            <p className="small muted mt">No reviews yet. Only buyers with a delivered order can review.</p>
          ) : (
            <div className="col mt">
              {reviews.map((r) => (
                <div key={r.id} className="card tight">
                  <div className="row between">
                    <Link to={`/u/${r.username}`} className="small bold">{r.full_name}</Link>
                    <Stars rating={r.rating} />
                  </div>
                  {r.body && <p className="small mt">{r.body}</p>}
                  <div className="tiny muted">{date(r.created_at)}</div>
                </div>
              ))}
            </div>
          )}
          {!user && <p className="small muted mt"><Link className="link" to="/login">Sign in</Link> to buy and review.</p>}
        </div>
      </div>
    </PublicShell>
  );
}

export function StorePage() {
  const { slug } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => { api(`/marketplace/store/${slug}`).then(setData).catch(setError); }, [slug]);

  return (
    <PublicShell>
      <div className="container section">
        {error ? <ErrorBox error={error} /> : !data ? <LoadingBlock /> : (
          <>
            <div className="card">
              <div className="row between wrap">
                <div>
                  <div className="eyebrow">Storefront</div>
                  <h1 style={{ fontSize: '1.7rem', marginTop: 6 }}>{data.store.name}</h1>
                  <p className="small muted">@{data.store.username} · {data.listings.length} listing(s)</p>
                </div>
                <Badge tone="green">approved seller</Badge>
              </div>
              {data.store.description && <p className="small muted mt">{data.store.description}</p>}
            </div>
            {data.listings.length === 0 ? (
              <div className="card mt"><Empty icon="tag" title="No active listings" text="This store has not published anything yet." /></div>
            ) : (
              <div className="grid auto mt-lg">
                {data.listings.map((l) => (
                  <Link key={l.id} to={`/marketplace/${l.id}`} className="listing-card">
                    <div className="listing-thumb">
                      {l.images?.[0] ? <img src={l.images[0]} alt={l.title} /> : <Icon name="tag" size={26} />}
                    </div>
                    <div className="listing-body">
                      <strong className="truncate">{l.title}</strong>
                      <span className="listing-price">{l.currency} {Number(l.price).toFixed(2)}</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </PublicShell>
  );
}
