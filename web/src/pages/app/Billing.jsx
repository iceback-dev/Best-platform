import { useEffect, useState } from 'react';
import { get, post, money } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useToast, Spinner } from '../../lib/ui';
import { IconCheck, IconWallet, IconShield } from '../../components/Icons';

export default function Billing() {
  const { subscription, refresh } = useAuth();
  const { ok, err } = useToast();
  const [plans, setPlans] = useState(null);
  const [period, setPeriod] = useState('month');
  const [busy, setBusy] = useState('');

  useEffect(() => { get('/plans').then(setPlans).catch(() => setPlans([])); }, []);

  const choose = async (plan) => {
    if (plan.is_enterprise) { window.location.href = '/contact'; return; }
    setBusy(plan.code);
    try {
      const res = await post('/app/subscription', { planCode: plan.code, period });
      await refresh();
      ok(res.status === 'active' ? `You are now on ${plan.name}.` : `${plan.name} selected — payment reference required.`);
    } catch (e) {
      err(e.message);
    } finally {
      setBusy('');
    }
  };

  if (!subscription) return <Spinner />;

  return (
    <>
      <div>
        <span className="eyebrow">Account</span>
        <h1 style={{ fontSize: 'clamp(1.4rem, 2.4vw, 1.9rem)', marginTop: '0.3rem' }}>Billing &amp; plan</h1>
        <p className="small muted">Your current plan, limits and how to pay.</p>
      </div>

      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', alignItems: 'start' }}>
        <div className="card">
          <div className="row-between">
            <div>
              <div className="kpi-label">Current plan</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, marginTop: 2 }}>{subscription.name}</div>
            </div>
            <span className={`badge ${subscription.status === 'active' ? 'badge-ok' : 'badge-warn'}`}>{String(subscription.status).replace('_', ' ')}</span>
          </div>
          <hr className="hr" />
          <div className="stack" style={{ gap: '0.55rem' }}>
            <div className="row-between small"><span className="muted">Billing period</span><span style={{ textTransform: 'capitalize' }}>{subscription.period || 'month'}</span></div>
            <div className="row-between small"><span className="muted">Amount</span><span>{money(subscription.period === 'year' ? subscription.priceYear : subscription.priceMonth)}</span></div>
            <div className="row-between small"><span className="muted">Renews</span><span>{subscription.renewsAt || '—'}</span></div>
          </div>
        </div>

        <div className="card">
          <div className="row" style={{ gap: '0.5rem', marginBottom: '0.5rem' }}>
            <IconWallet width="18" height="18" />
            <strong>How to pay</strong>
          </div>
          <p className="small muted">
            Choose a plan below. ICEBACK creates a payment record with a unique reference.
            Pay by EcoCash, OneMoney, bank transfer or international card, then our team confirms it.
          </p>
          <div className="notice" style={{ marginTop: '0.7rem' }}>
            <IconShield width="16" height="16" style={{ flex: 'none', marginTop: 2 }} />
            <span className="small">
              No card is charged automatically and no gateway is shown as connected until the account
              holder verifies merchant ownership. Never send us a PIN or card number.
            </span>
          </div>
          <a href="tel:+263788377887" className="btn btn-ghost btn-block" style={{ marginTop: '0.7rem' }}>Pay by phone · +263 78 837 7887</a>
        </div>
      </div>

      <div className="row-between" style={{ flexWrap: 'wrap', gap: '0.6rem' }}>
        <strong>Change plan</strong>
        <div className="chip-row">
          <button className={`chip${period === 'month' ? ' active' : ''}`} onClick={() => setPeriod('month')}>Monthly</button>
          <button className={`chip${period === 'year' ? ' active' : ''}`} onClick={() => setPeriod('year')}>Yearly — 2 months free</button>
        </div>
      </div>

      {!plans ? <Spinner /> : (
        <div className="price-grid">
          {plans.map((p) => {
            const current = p.code === subscription.code;
            const price = period === 'year' ? p.price_year : p.price_month;
            return (
              <div key={p.code} className={`card plan${current ? ' featured' : ''}`}>
                {current ? <span className="badge badge-ok">Current plan</span> : null}
                <h3>{p.name}</h3>
                <div className="plan-price">
                  {p.is_enterprise ? <b style={{ fontSize: '1.4rem' }}>Custom</b> : <><b>${price}</b><span className="muted small">/{period}</span></>}
                </div>
                <ul className="plan-features">
                  {p.features.slice(0, 5).map((f) => <li key={f}><IconCheck />{f}</li>)}
                </ul>
                <button
                  className={`btn btn-block${current ? ' btn-ghost' : ' btn-primary'}`}
                  style={{ marginTop: 'auto' }}
                  disabled={current || busy === p.code}
                  onClick={() => choose(p)}
                >
                  {current ? 'Active' : busy === p.code ? 'Working…' : p.is_enterprise ? 'Talk to sales' : `Switch to ${p.name}`}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
