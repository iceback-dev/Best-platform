import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PublicShell from '../components/PublicShell';
import { api } from '../lib/api';
import { money, number } from '../lib/format';
import { useAuth } from '../lib/auth';

const LIMIT_LABELS = [
  ['members', 'team members'],
  ['customers', 'customers'],
  ['products', 'products'],
  ['invoices_month', 'invoices / month'],
  ['ai_monthly', 'AI questions / month'],
  ['storage_mb', 'storage MB'],
  ['branches', 'branches'],
];

export default function Pricing() {
  const [plans, setPlans] = useState([]);
  const [addons, setAddons] = useState([]);
  const [cycle, setCycle] = useState('monthly');
  const { user } = useAuth();

  useEffect(() => {
    api('/billing/plans').then((d) => setPlans(d.items)).catch(() => {});
    api('/billing/addons').then((d) => setAddons(d.items)).catch(() => {});
  }, []);

  return (
    <PublicShell>
      <section className="section">
        <div className="container">
          <div className="center">
            <div className="eyebrow">Pricing</div>
            <h1 style={{ fontSize: 'clamp(1.9rem, 3.6vw, 2.8rem)', margin: '10px 0' }}>Plans that grow with the business</h1>
            <p className="muted" style={{ maxWidth: 620, margin: '0 auto' }}>
              Every plan is enforced by the server. Limits are real capacity, not marketing copy — when you
              reach one, ICEBACK asks you to upgrade instead of silently failing.
            </p>
            <div className="row" style={{ justifyContent: 'center', marginTop: 18 }}>
              <button className={`chip ${cycle === 'monthly' ? 'active' : ''}`} onClick={() => setCycle('monthly')}>Monthly</button>
              <button className={`chip ${cycle === 'yearly' ? 'active' : ''}`} onClick={() => setCycle('yearly')}>Yearly (2 months free)</button>
            </div>
          </div>

          <div className="grid three mt-lg">
            {plans.map((plan) => {
              const price = cycle === 'yearly' ? plan.price_yearly : plan.price_monthly;
              const featured = plan.code === 'professional';
              return (
                <div key={plan.code} className={`price-card ${featured ? 'featured' : ''}`}>
                  <div className="row between">
                    <strong>{plan.name}</strong>
                    {featured && <span className="badge purple">Popular</span>}
                  </div>
                  <div className="price">
                    {plan.custom_pricing ? 'Custom' : price === 0 ? 'Free' : money(price)}
                    {!plan.custom_pricing && price > 0 && <span className="small muted"> /{cycle === 'yearly' ? 'year' : 'month'}</span>}
                  </div>
                  <ul>
                    {(plan.features || []).map((f) => <li key={f}>{f}</li>)}
                  </ul>
                  <div className="col small muted" style={{ gap: 4, marginTop: 'auto' }}>
                    {LIMIT_LABELS.map(([key, label]) => (
                      <span key={key}>{number(plan.limits?.[key])} {label}</span>
                    ))}
                  </div>
                  {plan.custom_pricing ? (
                    <Link to="/contact" className="btn btn-block">Talk to sales</Link>
                  ) : user ? (
                    <Link to="/app/billing" className="btn btn-primary btn-block">Choose {plan.name}</Link>
                  ) : (
                    <Link to="/register" className="btn btn-primary btn-block">Start with {plan.name}</Link>
                  )}
                </div>
              );
            })}
          </div>

          <h2 className="mt-lg">Optional add-ons</h2>
          <p className="muted small mb">Buy once or recurring — each add-on is activated only after its payment is verified.</p>
          <div className="grid auto">
            {addons.map((addon) => (
              <div key={addon.code} className="card tight">
                <div className="row between">
                  <strong className="small">{addon.name}</strong>
                  <span className="badge neutral">{addon.billing === 'recurring' ? 'recurring' : 'one-time'}</span>
                </div>
                <p className="small muted" style={{ marginTop: 6 }}>{addon.description}</p>
                <div className="row between mt">
                  <strong>{money(addon.price)}</strong>
                  <Link to={user ? '/app/billing' : '/register'} className="btn btn-sm">Add</Link>
                </div>
              </div>
            ))}
          </div>

          <div className="card mt-lg">
            <h3>What happens when you upgrade?</h3>
            <p className="small muted mt">
              Choosing a paid plan creates a payment record with a unique reference. An administrator
              verifies the payment (or the card gateway confirms it, once connected) and your plan is
              activated immediately with the new limits. ICEBACK never activates a plan from a screenshot.
            </p>
            <p className="small muted mt">
              Enterprise capacity is quoted individually. Use the contact form and our team will prepare a
              written quote — nothing is charged automatically.
            </p>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
