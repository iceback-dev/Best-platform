import { Link, useParams } from 'react-router-dom';
import { DIVISIONS, statusBadge, statusLabel } from '../data/divisions';
import { IconArrow, IconCheck, IconPhone, IconShield } from '../components/Icons';
import NotFound from './NotFound';

const LIVE_CTA = {
  'business-cloud': { to: '/app', label: 'Open Business Cloud' },
  'smart-ai': { to: '/app/ai', label: 'Talk to SMART AI' },
  marketplace: { to: '/marketplace', label: 'Browse the marketplace' },
  jobs: { to: '/jobs', label: 'See open roles' },
  academy: { to: '/academy', label: 'Start learning' },
};

export default function Division() {
  const { slug } = useParams();
  const division = DIVISIONS.find((d) => d.slug === slug);
  if (!division) return <NotFound />;
  const cta = LIVE_CTA[division.slug];

  return (
    <>
      <div className="page-head">
        <div className="container">
          <div className="breadcrumb">
            <Link to="/">Home</Link> / <Link to="/divisions">Divisions</Link> / <span>{division.short}</span>
          </div>
          <div className="row-wrap" style={{ marginBottom: '0.6rem' }}>
            <span className={`badge ${statusBadge(division.status)}`}>{statusLabel(division.status)}</span>
          </div>
          <h1>{division.name}</h1>
          <p className="lead" style={{ fontSize: '1.15rem' }}>{division.tagline}</p>
          <div className="row-wrap" style={{ marginTop: '1.4rem' }}>
            {cta ? <Link to={cta.to} className="btn btn-primary">{cta.label}</Link> : null}
            <Link to="/contact" className="btn btn-ghost">Talk to our team <IconArrow width="16" height="16" /></Link>
          </div>
        </div>
      </div>

      <section className="section-tight">
        <div className="container">
          <div className="grid" style={{ gridTemplateColumns: '1.3fr 0.7fr', gap: 'clamp(1.2rem, 3vw, 2.4rem)', alignItems: 'start' }}>
            <div className="stack" style={{ gap: '1.2rem' }}>
              <div className="card">
                <h2 style={{ fontSize: '1.3rem', marginBottom: '0.7rem' }}>What it does</h2>
                <p className="muted" style={{ lineHeight: 1.7 }}>{division.summary}</p>
              </div>
              <div className="card">
                <h3 style={{ marginBottom: '0.9rem' }}>Included features</h3>
                <ul className="plan-features">
                  {division.features.map((f) => <li key={f}><IconCheck />{f}</li>)}
                </ul>
              </div>
              {division.needs ? (
                <div className="notice">
                  <IconShield width="18" height="18" style={{ flex: 'none', marginTop: 2 }} />
                  <span><strong>What is still needed:</strong> {division.needs}</span>
                </div>
              ) : null}
            </div>

            <div className="stack">
              <div className="card">
                <h3 style={{ marginBottom: '0.6rem' }}>Available on</h3>
                <p className="small muted">Every plan includes the divisions marked Live. Higher plans add more capacity and automation.</p>
                <Link to="/pricing" className="btn btn-ghost btn-block" style={{ marginTop: '0.9rem' }}>Compare plans</Link>
              </div>
              <div className="card">
                <h3 style={{ marginBottom: '0.5rem' }}>Need a hand?</h3>
                <p className="small muted">Our team answers within one business day.</p>
                <a href="tel:+263788377887" className="btn btn-primary btn-block" style={{ marginTop: '0.9rem' }}>
                  <IconPhone width="16" height="16" /> +263 78 837 7887
                </a>
                <a href="https://wa.me/263788377887" target="_blank" rel="noreferrer" className="btn btn-ghost btn-block" style={{ marginTop: '0.5rem' }}>WhatsApp</a>
              </div>
            </div>
          </div>

          <div style={{ marginTop: '2.4rem' }}>
            <h3 style={{ marginBottom: '1rem' }}>Other divisions</h3>
            <div className="row-wrap">
              {DIVISIONS.filter((d) => d.slug !== division.slug).slice(0, 8).map((d) => (
                <Link key={d.slug} to={`/divisions/${d.slug}`} className="chip">{d.short}</Link>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
