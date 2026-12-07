import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { get } from '../lib/api';
import { useAuth } from '../lib/auth';
import { IconCheck, IconPhone, IconArrow } from '../components/Icons';
import { Spinner } from '../lib/ui';

const LIMIT_LABELS = [
  ['customers', 'Customers'],
  ['products', 'Products'],
  ['invoices_month', 'Invoices / month'],
  ['ai_month', 'AI questions / month'],
  ['team', 'Team members'],
  ['storage_mb', 'Storage'],
];

const fmtLimit = (v, key) => {
  if (v === -1) return 'Custom';
  if (key === 'storage_mb') return v >= 1024 ? `${v / 1024} GB` : `${v} MB`;
  return v.toLocaleString('en-US');
};

export default function Pricing() {
  const [plans, setPlans] = useState(null);
  const [period, setPeriod] = useState('month');
  const { user } = useAuth();

  useEffect(() => {
    get('/plans').then(setPlans).catch(() => setPlans([]));
  }, []);

  return (
    <>
      <div className="page-head center">
        <div className="container">
          <span className="eyebrow">Pricing</span>
          <h1 style={{ marginTop: '0.6rem' }}>Start free. Upgrade when it pays for itself.</h1>
          <p className="lead" style={{ margin: '0.8rem auto 0' }}>
            Every plan includes the ICEBACK Business Cloud, SMART AI and Marketplace access.
            Limits are configurable, and you can change plan at any time.
          </p>
          <div className="row" style={{ justifyContent: 'center', marginTop: '1.4rem' }}>
            <div className="chip-row">
              <button className={`chip${period === 'month' ? ' active' : ''}`} onClick={() => setPeriod('month')}>Monthly</button>
              <button className={`chip${period === 'year' ? ' active' : ''}`} onClick={() => setPeriod('year')}>Yearly — 2 months free</button>
            </div>
          </div>
        </div>
      </div>

      <section className="section-tight">
        <div className="container">
          {!plans ? <Spinner label="Loading plans" /> : (
            <>
              <div className="price-grid">
                {plans.map((p) => {
                  const price = period === 'year' ? p.price_year : p.price_month;
                  const featured = p.code === 'professional';
                  return (
                    <div key={p.code} className={`card plan${featured ? ' featured' : ''}`}>
                      {featured ? <span className="badge badge-violet">Most popular</span> : null}
                      <h3>{p.name}</h3>
                      <div className="plan-price">
                        {p.is_enterprise ? (
                          <b style={{ fontSize: '1.5rem' }}>Custom</b>
                        ) : (
                          <>
                            <b>${price}</b>
                            <span className="muted small">/{period}</span>
                          </>
                        )}
                      </div>
                      <span className="small muted">{p.tagline}</span>
                      <ul className="plan-features">
                        {p.features.map((f) => <li key={f}><IconCheck />{f}</li>)}
                      </ul>
                      <Link
                        to={p.is_enterprise ? '/contact' : user ? '/app/billing' : '/register'}
                        className={`btn btn-block${featured ? ' btn-primary' : ' btn-ghost'}`}
                        style={{ marginTop: 'auto' }}
                      >
                        {p.is_enterprise ? 'Talk to sales' : p.price_month === 0 ? 'Start free' : `Choose ${p.name}`}
                      </Link>
                    </div>
                  );
                })}
              </div>

              <div className="card" style={{ marginTop: '1.6rem', padding: 0, overflow: 'hidden' }}>
                <div className="table-wrap" style={{ border: 0 }}>
                  <table>
                    <thead>
                      <tr>
                        <th>Plan limits</th>
                        {plans.map((p) => <th key={p.code} className="td-right">{p.name}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {LIMIT_LABELS.map(([key, label]) => (
                        <tr key={key}>
                          <td>{label}</td>
                          {plans.map((p) => (
                            <td key={p.code} className="td-right mono small">{fmtLimit(p.limits[key], key)}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid grid-2" style={{ marginTop: '1.6rem' }}>
                <div className="card">
                  <h3 style={{ marginBottom: '0.6rem' }}>Optional add-ons</h3>
                  <p className="small muted">
                    Extra storage, extra AI usage, additional team members, additional branches, AI voice
                    packages, marketing packages, website creation, creative services, GPS tracking and
                    fleet management — available as one-time purchases or recurring add-ons.
                  </p>
                  <Link to="/contact" className="btn btn-ghost btn-sm" style={{ marginTop: '0.8rem' }}>Ask about add-ons <IconArrow width="14" height="14" /></Link>
                </div>
                <div className="card">
                  <h3 style={{ marginBottom: '0.6rem' }}>Fair use, honestly stated</h3>
                  <p className="small muted">
                    “Unlimited” refers to the ICEBACK plan name, not infinite provider resources.
                    AI answers, storage and messages cost us money to serve, so every plan has a
                    generous but real allowance. You will always see your usage before you hit it.
                  </p>
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      <section className="section">
        <div className="container center">
          <h2>Not sure which plan fits?</h2>
          <p className="lead" style={{ margin: '0.8rem auto 1.4rem' }}>Tell us what your business does and we will recommend one.</p>
          <div className="row-wrap" style={{ justifyContent: 'center' }}>
            <Link to="/contact" className="btn btn-primary">Contact us</Link>
            <a href="tel:+263788377887" className="btn btn-ghost"><IconPhone width="16" height="16" /> +263 78 837 7887</a>
          </div>
        </div>
      </section>
    </>
  );
}
