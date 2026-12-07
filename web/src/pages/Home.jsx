import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DIVISIONS, statusBadge, statusLabel } from '../data/divisions';
import { BarChart } from '../components/Charts';
import AdSlot from '../components/AdSlot';
import { get, money } from '../lib/api';
import {
  IconArrow, IconCheck, IconGlobe, IconMic, IconSpark, IconStore, IconUsers, IconBox,
  IconInvoice, IconChart, IconShield, IconPhone,
} from '../components/Icons';

const ICONS = {
  cloud: IconBox, spark: IconSpark, pin: IconGlobe, camera: IconSpark, bulb: IconSpark,
  store: IconStore, code: IconChart, wallet: IconInvoice, grid: IconBox, play: IconSpark,
  briefcase: IconUsers, shield: IconShield, home: IconBox, truck: IconBox, book: IconBox,
};

const INDUSTRIES = ['Shops', 'Restaurants', 'Schools', 'Construction', 'Transport', 'Cleaning', 'Repair', 'Professional services'];

const SAMPLE = [
  { lang: 'Shona', q: 'Mhoro, ndinoda kuziva mutengo weplan.', a: 'ICEBACK Business Cloud inotanga mahara. Starter i $5 pamwedzi.' },
  { lang: 'Ndebele', q: 'Sawubona, ngifuna ukudayisa izinto.', a: 'Vula Business Cloud → Products, faka izinto zakho, bese uqala ukudayisa.' },
  { lang: 'English', q: 'How do I create an invoice?', a: 'Open Invoices → New invoice. ICEBACK totals it and adds 15% VAT for you.' },
];

export default function Home() {
  const [listings, setListings] = useState([]);
  const [plans, setPlans] = useState([]);
  const [sample, setSample] = useState(0);

  useEffect(() => {
    get('/marketplace').then((rows) => setListings(rows.slice(0, 4))).catch(() => {});
    get('/plans').then((rows) => setPlans(rows.filter((p) => ['free', 'starter', 'professional', 'unlimited'].includes(p.code)))).catch(() => {});
  }, []);

  useEffect(() => {
    const t = setInterval(() => setSample((i) => (i + 1) % SAMPLE.length), 5200);
    return () => clearInterval(t);
  }, []);

  const highlights = DIVISIONS.filter((d) => ['business-cloud', 'smart-ai', 'marketplace', 'track', 'social-boost', 'academy'].includes(d.slug));
  const chart = [
    { month: 'Jul', income: 820, expense: 540 }, { month: 'Aug', income: 1040, expense: 610 },
    { month: 'Sep', income: 960, expense: 580 }, { month: 'Oct', income: 1280, expense: 700 },
    { month: 'Nov', income: 1520, expense: 760 }, { month: 'Dec', income: 1810, expense: 820 },
  ];

  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div className="reveal">
            <span className="eyebrow">ICEBACK TECHNOLOGIES</span>
            <h1>
              Technology that moves<br />
              <span className="gradient-text">businesses forward.</span>
            </h1>
            <p className="lead">
              The ICEBACK Business Cloud, a multilingual Smart AI, a global Marketplace and 12 more
              divisions — built for hustlers, shops, schools, restaurants and companies across
              Zimbabwe, Africa and the world.
            </p>
            <div className="hero-actions">
              <Link to="/register" className="btn btn-primary btn-lg">Start free — no card</Link>
              <Link to="/divisions" className="btn btn-ghost btn-lg">Explore divisions <IconArrow width="17" height="17" /></Link>
            </div>
            <div className="hero-stats">
              <div className="hero-stat"><b>15</b><span>connected divisions</span></div>
              <div className="hero-stat"><b>7</b><span>languages in Smart AI</span></div>
              <div className="hero-stat"><b>$0</b><span>to start, forever</span></div>
            </div>
          </div>

          <div className="hero-visual reveal delay-2">
            <div className="orb orb-a" />
            <div className="orb orb-b" />
            <div className="hero-card">
              <div className="mock-bar"><span className="mock-dot" /><span className="mock-dot" /><span className="mock-dot" /></div>
              <div className="row-between" style={{ padding: '0 0.4rem 0.7rem' }}>
                <div>
                  <div className="tiny muted">Chiedza Traders · this month</div>
                  <div style={{ fontSize: '1.5rem', fontWeight: 800, letterSpacing: '-0.03em' }}>$1,810.40</div>
                </div>
                <span className="badge badge-ok">+18.4%</span>
              </div>
              <div className="mock-row">
                <span className="small">Invoices paid</span><span className="mock-amount">12</span>
              </div>
              <div className="mock-row">
                <span className="small">Low stock alerts</span><span className="mock-amount" style={{ color: '#ffc987' }}>2</span>
              </div>
              <div className="mock-row" style={{ marginBottom: 0 }}>
                <span className="small">AI questions today</span><span className="mock-amount">4 / 100</span>
              </div>
              <div style={{ padding: '0.6rem 0.4rem 0.2rem' }}>
                <BarChart data={chart} height={150} />
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="container"><AdSlot placement="home" /></div>

      <section className="section-tight">
        <div className="container">
          <div className="row-wrap" style={{ justifyContent: 'center', gap: '0.5rem' }}>
            <span className="small muted" style={{ marginRight: '0.4rem' }}>Built for</span>
            {INDUSTRIES.map((i) => <span key={i} className="chip">{i}</span>)}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="row-between" style={{ marginBottom: '1.6rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <div>
              <span className="eyebrow">The ecosystem</span>
              <h2 style={{ marginTop: '0.6rem' }}>One company. Fifteen connected products.</h2>
              <p className="lead" style={{ marginTop: '0.6rem' }}>
                Every division shares one login, one workspace and one set of permissions.
              </p>
            </div>
            <Link to="/divisions" className="btn btn-ghost">View all divisions <IconArrow width="16" height="16" /></Link>
          </div>
          <div className="grid grid-3">
            {highlights.map((d, i) => {
              const Icon = ICONS[d.icon] || IconSpark;
              return (
                <Link to={`/divisions/${d.slug}`} key={d.slug} className={`card card-hover card-glow division-card reveal delay-${(i % 3) + 1}`}>
                  <div className="feature-icon"><Icon /></div>
                  <div className="row" style={{ gap: '0.4rem', flexWrap: 'wrap' }}>
                    <h3>{d.name}</h3>
                    <span className={`badge ${statusBadge(d.status)}`}>{statusLabel(d.status)}</span>
                  </div>
                  <p>{d.summary}</p>
                  <span className="link-arrow">Explore <IconArrow width="15" height="15" /></span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 'clamp(1.5rem, 4vw, 3.5rem)', alignItems: 'center' }}>
            <div>
              <span className="eyebrow">ICEBACK Business Cloud</span>
              <h2 style={{ margin: '0.6rem 0 0.9rem' }}>The whole business, finally in one place.</h2>
              <p className="lead">
                Stop juggling a notebook, a WhatsApp chat and a spreadsheet. Record customers, stock,
                invoices and expenses once, and see your real profit.
              </p>
              <ul className="plan-features" style={{ marginTop: '1.2rem' }}>
                {['Customers and CRM records', 'Products, stock and low-stock alerts', 'Invoices with automatic VAT and totals', 'Cash-flow and profit reports'].map((f) => (
                  <li key={f}><IconCheck />{f}</li>
                ))}
              </ul>
              <Link to="/divisions/business-cloud" className="btn btn-primary" style={{ marginTop: '1.4rem' }}>See how it works</Link>
            </div>
            <div className="card" style={{ padding: '1.2rem' }}>
              <div className="row-between" style={{ marginBottom: '0.9rem' }}>
                <strong className="small">Monthly performance</strong>
                <span className="badge badge-blue">Live data</span>
              </div>
              <BarChart data={chart} height={220} />
              <div className="grid grid-3" style={{ marginTop: '1rem', gap: '0.6rem' }}>
                <div className="kpi"><span className="kpi-label">Income</span><span className="kpi-value" style={{ fontSize: '1.05rem' }}>$1,810</span></div>
                <div className="kpi"><span className="kpi-label">Expenses</span><span className="kpi-value" style={{ fontSize: '1.05rem' }}>$820</span></div>
                <div className="kpi"><span className="kpi-label">Profit</span><span className="kpi-value" style={{ fontSize: '1.05rem', color: '#7fe0a8' }}>$990</span></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="card" style={{ padding: 'clamp(1.4rem, 3vw, 2.4rem)', background: 'linear-gradient(150deg, rgba(59,123,255,0.14), rgba(168,85,247,0.10))' }}>
            <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 'clamp(1.5rem, 4vw, 3rem)', alignItems: 'center' }}>
              <div>
                <span className="eyebrow">ICEBACK SMART AI</span>
                <h2 style={{ margin: '0.6rem 0 0.9rem' }}>It hears you. In Shona, English and more.</h2>
                <p className="lead">
                  Speak or type. SMART AI understands Shona, English, Ndebele, Swahili, French,
                  Portuguese and Spanish — and can read its answer back out loud.
                </p>
                <div className="row-wrap" style={{ marginTop: '1.1rem' }}>
                  {['Shona', 'English', 'Ndebele', 'Swahili', 'French', 'Portuguese', 'Spanish'].map((l) => (
                    <span key={l} className={`lang-chip${SAMPLE[sample].lang === l ? ' active' : ''}`}>{l}</span>
                  ))}
                </div>
                <div className="row" style={{ marginTop: '1.4rem', gap: '0.6rem', flexWrap: 'wrap' }}>
                  <Link to="/register" className="btn btn-primary">Try Smart AI free</Link>
                  <span className="small muted row" style={{ gap: '0.35rem' }}><IconMic width="16" height="16" /> Voice + text</span>
                </div>
              </div>
              <div className="stack" style={{ gap: '0.6rem' }}>
                <div className="bubble user" style={{ alignSelf: 'flex-end' }}>{SAMPLE[sample].q}</div>
                <div className="bubble ai">
                  {SAMPLE[sample].a}
                  <span className="bubble-meta">ICEBACK SMART AI · {SAMPLE[sample].lang}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {listings.length ? (
        <section className="section">
          <div className="container">
            <div className="row-between" style={{ marginBottom: '1.4rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
              <div>
                <span className="eyebrow">ICEBACK Marketplace</span>
                <h2 style={{ marginTop: '0.6rem' }}>Buy and sell across the world.</h2>
              </div>
              <Link to="/marketplace" className="btn btn-ghost">Browse marketplace <IconArrow width="16" height="16" /></Link>
            </div>
            <div className="grid grid-4">
              {listings.map((l) => (
                <Link to="/marketplace" key={l.id} className="card card-hover product-card">
                  <div className="product-media"><IconStore /></div>
                  <div className="row-between" style={{ gap: '0.4rem' }}>
                    <strong className="small" style={{ lineHeight: 1.3 }}>{l.title}</strong>
                  </div>
                  <div className="row-between">
                    <span className="price-tag">{money(l.price)}</span>
                    <span className="badge">{l.condition === 'new' ? 'New' : 'Used'}</span>
                  </div>
                  <span className="tiny muted">{l.location || 'Digital'} · ★ {l.rating}</span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <section className="section">
        <div className="container">
          <div className="center" style={{ marginBottom: '2rem' }}>
            <span className="eyebrow">Pricing</span>
            <h2 style={{ marginTop: '0.6rem' }}>Start free. Pay only when you grow.</h2>
          </div>
          <div className="price-grid">
            {plans.map((p) => (
              <div key={p.code} className={`card plan${p.code === 'professional' ? ' featured' : ''}`}>
                {p.code === 'professional' ? <span className="badge badge-violet">Most popular</span> : null}
                <h3>{p.name}</h3>
                <div className="plan-price">
                  <b>${p.price_month}</b>
                  <span className="muted small">/month</span>
                </div>
                <span className="small muted">{p.tagline}</span>
                <ul className="plan-features">
                  {p.features.slice(0, 4).map((f) => <li key={f}><IconCheck />{f}</li>)}
                </ul>
                <Link to="/pricing" className="btn btn-ghost btn-block" style={{ marginTop: 'auto' }}>Compare plans</Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="card center" style={{ padding: 'clamp(2rem, 5vw, 3.4rem)', background: 'var(--grad-soft)' }}>
            <h2>Ready to move your business forward?</h2>
            <p className="lead" style={{ margin: '0.8rem auto 1.5rem' }}>
              Create a free workspace in under a minute. Talk to us any time on +263 78 837 7887.
            </p>
            <div className="row-wrap" style={{ justifyContent: 'center' }}>
              <Link to="/register" className="btn btn-primary btn-lg">Create free account</Link>
              <a href="tel:+263788377887" className="btn btn-ghost btn-lg"><IconPhone width="17" height="17" /> +263 78 837 7887</a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
