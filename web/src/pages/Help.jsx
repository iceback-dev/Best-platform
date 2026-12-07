import { useState } from 'react';
import { Link } from 'react-router-dom';
import { IconPhone, IconArrow } from '../components/Icons';

const FAQS = [
  ['Is the free plan really free?', 'Yes. The Free plan is $0 forever with 50 customers, 50 products, 10 invoices a month and 10 AI questions a day. You only pay when you need more capacity.'],
  ['Does ICEBACK SMART AI understand Shona?', 'Yes. It detects Shona, English, Ndebele, Swahili, French, Portuguese and Spanish, and replies in the same language. Voice input uses your browser speech engine — for Shona the browser may transcribe approximately, so SMART AI asks you to confirm if it is unsure.'],
  ['Do I need to buy AI credits?', 'No. SMART AI runs on an offline engine by default so it never runs out of credits. If the workspace owner connects a paid AI provider, answers become richer — but the app works without one.'],
  ['How do payments work?', 'Marketplace orders and plan changes create a unique reference and a record marked “awaiting payment”. An administrator confirms payment after it is received. We never collect mobile-money PINs or card details, and no gateway is shown as connected until the account holder verifies it.'],
  ['Can I use ICEBACK on my phone?', 'Yes. The website is mobile-first and can be installed on Android as an app from your browser menu (“Add to Home screen”).'],
  ['How do I track my own vehicle or equipment?', 'ICEBACK TRACK requires a compatible GPS device and provider credentials. Register the device with consent, then connect the provider. Nothing is tracked without the owner’s permission.'],
  ['What happens if a seller does not deliver?', 'Open a dispute from your order. ICEBACK support reviews the order, messages both sides and can record a refund. Seller payouts are released only through verified transaction workflows.'],
  ['How do I cancel or change my plan?', 'Open Billing in your workspace and choose another plan. Downgrades take effect immediately and your data stays intact.'],
];

export default function Help() {
  const [open, setOpen] = useState(0);
  return (
    <>
      <div className="page-head">
        <div className="container">
          <span className="eyebrow">Help centre</span>
          <h1 style={{ marginTop: '0.6rem' }}>Questions, answered.</h1>
          <p className="lead">If your answer is not here, call us — a real person picks up.</p>
        </div>
      </div>

      <section className="section-tight" style={{ paddingBottom: '4rem' }}>
        <div className="container">
          <div className="grid" style={{ gridTemplateColumns: '1.4fr 0.6fr', gap: '1.6rem', alignItems: 'start' }}>
            <div className="stack" style={{ gap: '0.6rem' }}>
              {FAQS.map(([q, a], i) => (
                <div key={q} className="card" style={{ padding: 0, overflow: 'hidden' }}>
                  <button
                    onClick={() => setOpen(open === i ? -1 : i)}
                    className="row-between"
                    style={{ width: '100%', background: 'none', border: 0, padding: '1rem 1.2rem', cursor: 'pointer', textAlign: 'left', fontWeight: 700 }}
                    aria-expanded={open === i}
                  >
                    <span>{q}</span>
                    <span className="muted" style={{ fontSize: '1.1rem' }}>{open === i ? '−' : '+'}</span>
                  </button>
                  {open === i ? <p className="small muted" style={{ padding: '0 1.2rem 1.1rem', lineHeight: 1.7 }}>{a}</p> : null}
                </div>
              ))}
            </div>

            <div className="stack">
              <div className="card">
                <h3 style={{ marginBottom: '0.5rem' }}>Still stuck?</h3>
                <p className="small muted">Support hours: Monday to Friday, 08:00 – 17:00 CAT.</p>
                <a href="tel:+263788377887" className="btn btn-primary btn-block" style={{ marginTop: '0.9rem' }}>
                  <IconPhone width="16" height="16" /> +263 78 837 7887
                </a>
                <Link to="/contact" className="btn btn-ghost btn-block" style={{ marginTop: '0.5rem' }}>
                  Send a message <IconArrow width="15" height="15" />
                </Link>
              </div>
              <div className="card">
                <h3 style={{ marginBottom: '0.5rem' }}>Safety warning</h3>
                <p className="small muted">
                  ICEBACK never asks for your mobile-money PIN, bank password or card number, and no
                  genuine employer asks for payment to give you a job. Report anyone who does.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
