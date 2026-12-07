import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PublicShell from '../components/PublicShell';
import AdSlot from '../components/AdSlot';
import { api } from '../lib/api';
import { number } from '../lib/format';
import Icon from '../components/Icon';

const DIVISION_ICONS = {
  business_cloud: 'building', smart_ai: 'sparkles', track: 'pin', social_boost: 'megaphone',
  hustler_hub: 'rocket', marketplace: 'store', digital: 'code', pay: 'wallet', cloud: 'layers',
  creative: 'camera', jobs: 'briefcase', cyber: 'shield', smart_home: 'home', logistics: 'truck', academy: 'graduation',
};

export default function Landing() {
  const [stats, setStats] = useState(null);
  const [divisions, setDivisions] = useState([]);
  const [featured, setFeatured] = useState([]);
  const [integrations, setIntegrations] = useState([]);

  useEffect(() => {
    api('/public/stats').then((d) => setStats(d.stats)).catch(() => {});
    api('/public/divisions').then((d) => setDivisions(d.items)).catch(() => {});
    api('/marketplace/featured').then((d) => setFeatured(d.items)).catch(() => {});
    api('/public/integrations').then((d) => setIntegrations(d.items)).catch(() => {});
  }, []);

  const connected = integrations.filter((i) => i.status === 'CONNECTED').length;

  return (
    <PublicShell>
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <div className="eyebrow">ICEBACK TECHNOLOGIES</div>
            <h1>Technology that moves <span className="grad">businesses forward.</span></h1>
            <p className="lead">
              One account for your business, your storefront, your advertising and your team.
              Real records, real workflows — from a single hustler to a multi-branch company.
            </p>
            <div className="hero-actions">
              <Link to="/register" className="btn btn-primary btn-lg">Create your workspace</Link>
              <Link to="/divisions" className="btn btn-lg">Explore the platform</Link>
            </div>
            <div className="trust-strip">
              <span><Icon name="globe" size={14} /> Zimbabwe · Africa · Worldwide</span>
              <span><Icon name="shield" size={14} /> Company-level data isolation</span>
              <span><Icon name="wifi" size={14} /> {connected} live integration{connected === 1 ? '' : 's'}</span>
            </div>
          </div>
          <div className="hero-panel">
            <div className="row between mb">
              <strong style={{ fontSize: '0.86rem' }}>Live platform records</strong>
              <span className="badge green">real data</span>
            </div>
            <div className="mini-row"><span>Registered businesses</span><strong>{stats ? number(stats.businesses) : '—'}</strong></div>
            <div className="mini-row"><span>Active listings</span><strong>{stats ? number(stats.listings) : '—'}</strong></div>
            <div className="mini-row"><span>Open jobs</span><strong>{stats ? number(stats.jobs) : '—'}</strong></div>
            <div className="mini-row"><span>Orders fulfilled</span><strong>{stats ? number(stats.orders_fulfilled) : '—'}</strong></div>
            <p className="tiny muted" style={{ marginTop: 10 }}>
              These counters read directly from the platform database. ICEBACK never displays invented
              analytics or simulated payments.
            </p>
          </div>
        </div>
      </section>

      <section className="section tight">
        <div className="container">
          <div className="row between mb">
            <div>
              <div className="eyebrow">Products</div>
              <h2>Fifteen divisions, one platform</h2>
            </div>
            <Link to="/divisions" className="btn btn-sm">All divisions <Icon name="arrowRight" size={14} /></Link>
          </div>
          <div className="grid auto">
            {divisions.slice(0, 8).map((d) => (
              <Link key={d.code} to={`/divisions/${d.code}`} className="division-card">
                <div className="div-icon"><Icon name={DIVISION_ICONS[d.code] || 'layers'} size={20} /></div>
                <strong style={{ fontSize: '0.94rem' }}>{d.name}</strong>
                <span className="small muted">{d.tagline}</span>
                {d.status !== 'live' && <span className="badge amber" style={{ alignSelf: 'flex-start' }}>{d.status}</span>}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section tight">
        <div className="container">
          <AdSlot placement="home" />
        </div>
      </section>

      <section className="section tight">
        <div className="container">
          <div className="row between mb">
            <div>
              <div className="eyebrow">Marketplace</div>
              <h2>Recently listed</h2>
            </div>
            <Link to="/marketplace" className="btn btn-sm">Browse marketplace <Icon name="arrowRight" size={14} /></Link>
          </div>
          {featured.length === 0 ? (
            <div className="card"><p className="muted">No listings yet. Seller stores are reviewed before their products appear here.</p></div>
          ) : (
            <div className="grid auto">
              {featured.map((l) => (
                <Link key={l.id} to={`/marketplace/${l.id}`} className="listing-card">
                  <div className="listing-thumb">
                    {l.images?.[0] ? <img src={l.images[0]} alt={l.title} /> : <Icon name="tag" size={26} />}
                  </div>
                  <div className="listing-body">
                    <span className="small muted truncate">{l.category_name || 'Marketplace'}</span>
                    <strong className="truncate">{l.title}</strong>
                    <span className="listing-price">{l.currency} {Number(l.price).toFixed(2)}</span>
                    <span className="tiny muted truncate">{l.store_name}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="section">
        <div className="container grid two" style={{ alignItems: 'center' }}>
          <div>
            <div className="eyebrow">Built for the way business really works</div>
            <h2>One account, from first sale to payroll.</h2>
            <p className="muted mt">
              Add customers, quote, invoice, track stock, pay staff, publish products, run adverts and
              answer customers — without stitching five tools together. Every module shares the same
              records, so your numbers always match.
            </p>
            <ul className="col mt" style={{ gap: 10 }}>
              {[
                'Company-level isolation: your workspace only ever sees its own records.',
                'Plan limits enforced by the server, not hidden in the interface.',
                'Integrations stay marked NOT CONNECTED until real credentials are verified.',
                'Every administrator action is written to an audit log.',
              ].map((line) => (
                <li key={line} className="row" style={{ alignItems: 'flex-start' }}>
                  <Icon name="check" size={16} /><span className="small">{line}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="card">
            <h3>Start where you are</h3>
            <p className="small muted mt">Free forever includes a real workspace, 50 customers, 50 products and 10 invoices a month.</p>
            <div className="col mt">
              <Link to="/register" className="btn btn-primary">Create free account</Link>
              <Link to="/pricing" className="btn">Compare plans</Link>
            </div>
            <p className="tiny muted mt">
              Card and mobile-money gateways show as NOT CONNECTED until the merchant account is verified.
              Manual payments are recorded with a reference and confirmed by an administrator.
            </p>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
